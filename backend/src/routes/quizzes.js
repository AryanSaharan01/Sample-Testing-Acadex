import express from 'express';
import { body, param } from 'express-validator';
import QuizController from '../controllers/QuizController.js';
import CodingController from '../controllers/CodingController.js';
import { authenticateToken, requireRole, requireTeacherOrAdmin, optionalAuth } from '../middleware/auth.js';

const router = express.Router();

// Validation rules for quizzes
const createQuizValidation = [
  body('title')
    .trim()
    .isLength({ min: 2, max: 255 })
    .withMessage('Quiz title must be between 2 and 255 characters'),
  body('description')
    .optional()
    .isLength({ max: 1000 })
    .withMessage('Description cannot exceed 1000 characters'),
  body('subjectId')
    .isUUID()
    .withMessage('Invalid subject ID format'),
  body('timeLimit')
    .optional()
    .isInt({ min: 1, max: 300 })
    .withMessage('Time limit must be between 1 and 300 minutes'),
  body('passingScore')
    .optional()
    .isInt({ min: 0, max: 100 })
    .withMessage('Passing score must be between 0 and 100'),
  body('maxAttempts')
    .optional()
    .isInt({ min: 1, max: 10 })
    .withMessage('Maximum attempts must be between 1 and 10'),
];

const updateQuizValidation = [
  body('title')
    .optional()
    .trim()
    .isLength({ min: 2, max: 255 })
    .withMessage('Quiz title must be between 2 and 255 characters'),
  body('description')
    .optional()
    .isLength({ max: 1000 })
    .withMessage('Description cannot exceed 1000 characters'),
  body('timeLimit')
    .optional()
    .isInt({ min: 1, max: 300 })
    .withMessage('Time limit must be between 1 and 300 minutes'),
  body('passingScore')
    .optional()
    .isInt({ min: 0, max: 100 })
    .withMessage('Passing score must be between 0 and 100'),
  body('maxAttempts')
    .optional()
    .isInt({ min: 1, max: 10 })
    .withMessage('Maximum attempts must be between 1 and 10'),
];

const quizIdValidation = [
  param('id')
    .isUUID()
    .withMessage('Invalid quiz ID format')
];

const submitAnswersValidation = [
  body('attemptId')
    .isUUID()
    .withMessage('Invalid attempt ID format'),
  body('answers')
    .isObject()
    .withMessage('Answers must be an object'),
];

const addQuestionValidation = [
  body('questionText')
    .trim()
    .isLength({ min: 1, max: 1000 })
    .withMessage('Question text is required and must not exceed 1000 characters'),
  body('questionType')
    .isIn(['multiple_choice', 'true_false', 'short_answer', 'essay'])
    .withMessage('Invalid question type'),
  body('options')
    .optional()
    .isArray()
    .withMessage('Options must be an array'),
  body('correctAnswer')
    .notEmpty()
    .withMessage('Correct answer is required'),
  body('points')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Points must be between 1 and 100'),
];

// Validation rules for coding
const submitCodeValidation = [
  body('code')
    .trim()
    .isLength({ min: 1 })
    .withMessage('Code is required'),
  body('language')
    .isIn(['javascript', 'python', 'java', 'cpp', 'c'])
    .withMessage('Invalid programming language'),
];

const runCodeValidation = [
  body('code')
    .trim()
    .isLength({ min: 1 })
    .withMessage('Code is required'),
  body('language')
    .isIn(['javascript', 'python', 'java', 'cpp', 'c'])
    .withMessage('Invalid programming language'),
  body('input')
    .optional()
    .isString()
    .withMessage('Input must be a string'),
];

// Quiz Routes

// Get all quizzes
router.get('/', authenticateToken, QuizController.getAllQuizzes);

// Get quiz by ID
router.get('/:id', authenticateToken, quizIdValidation, QuizController.getQuizById);

// Create new quiz (Teachers and Admins only)
router.post('/', 
  authenticateToken, 
  requireTeacherOrAdmin, 
  createQuizValidation, 
  QuizController.createQuiz
);

// Update quiz
router.put('/:id', 
  authenticateToken, 
  quizIdValidation, 
  updateQuizValidation, 
  QuizController.updateQuiz
);

// Delete quiz
router.delete('/:id', 
  authenticateToken, 
  quizIdValidation, 
  QuizController.deleteQuiz
);

// Start quiz attempt (Students only)
router.post('/:id/start', 
  authenticateToken, 
  requireRole('student'), 
  quizIdValidation, 
  QuizController.startQuizAttempt
);

// Submit quiz answers (Students only)
router.post('/:id/submit', 
  authenticateToken, 
  requireRole('student'), 
  quizIdValidation, 
  submitAnswersValidation, 
  QuizController.submitQuizAnswers
);

// Get quiz attempts
router.get('/:id/attempts', 
  authenticateToken, 
  quizIdValidation, 
  QuizController.getQuizAttempts
);

// Get student's available quizzes
router.get('/student/available', 
  authenticateToken, 
  requireRole('student'), 
  QuizController.getStudentQuizzes
);

// Generate questions using AI (Teachers and Admins only)
router.post('/generate-questions', 
  authenticateToken, 
  requireTeacherOrAdmin,
  [
    body('topic').trim().isLength({ min: 1 }).withMessage('Topic is required'),
    body('difficulty').optional().isIn(['easy', 'medium', 'hard']).withMessage('Invalid difficulty'),
    body('count').optional().isInt({ min: 1, max: 20 }).withMessage('Count must be between 1 and 20')
  ],
  QuizController.generateQuestions
);

// Add question to quiz (Teachers and Admins only)
router.post('/:id/questions', 
  authenticateToken, 
  requireTeacherOrAdmin, 
  quizIdValidation, 
  addQuestionValidation, 
  QuizController.addQuestion
);

// Coding Routes

// Get coding problems
router.get('/coding/problems', optionalAuth, CodingController.getProblems);

// Get single coding problem
router.get('/coding/problems/:id', 
  optionalAuth, 
  [param('id').isUUID().withMessage('Invalid problem ID format')], 
  CodingController.getProblem
);

// Submit code solution (Students only)
router.post('/coding/problems/:id/submit', 
  authenticateToken, 
  requireRole('student'), 
  [param('id').isUUID().withMessage('Invalid problem ID format')], 
  submitCodeValidation, 
  CodingController.submitSolution
);

// Run code for testing
router.post('/coding/run', 
  authenticateToken, 
  runCodeValidation, 
  CodingController.runCode
);

// Get user submissions
router.get('/coding/submissions/:problemId?', 
  authenticateToken, 
  CodingController.getUserSubmissions
);

// Get coding statistics
router.get('/coding/stats', 
  authenticateToken, 
  requireRole('student'), 
  CodingController.getUserStats
);

export default router;