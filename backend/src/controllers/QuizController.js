import { validationResult } from 'express-validator';
import Quiz from '../models/Quiz.js';
import { query, transaction } from '../config/database.js';
import AIService from '../services/aiService.js';

class QuizController {
  // Get all quizzes
  static async getAllQuizzes(req, res) {
    try {
      const {
        subjectId,
        createdBy,
        isActive,
        page = 1,
        limit = 20
      } = req.query;

      const filters = {};
      if (subjectId) filters.subjectId = subjectId;
      if (createdBy) filters.createdBy = createdBy;
      if (isActive !== undefined) filters.isActive = isActive === 'true';

      filters.limit = parseInt(limit);
      filters.offset = (parseInt(page) - 1) * parseInt(limit);

      const quizzes = await Quiz.findAll(filters);

      res.json({
        success: true,
        quizzes: quizzes
      });
    } catch (error) {
      console.error('Get all quizzes error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }

  // Get quiz by ID
  static async getQuizById(req, res) {
    try {
      const { id } = req.params;
      const { includeAnswers = false } = req.query;

      const quiz = await Quiz.findById(id);
      if (!quiz) {
        return res.status(404).json({
          success: false,
          message: 'Quiz not found'
        });
      }

      // Check access permissions
      if (req.user.role === 'student') {
        // Check if student is enrolled in the subject
        const enrollmentCheck = await query(
          'SELECT * FROM subject_enrollments WHERE subject_id = $1 AND student_id = $2',
          [quiz.subjectId, req.user.id]
        );

        if (enrollmentCheck.rows.length === 0) {
          return res.status(403).json({
            success: false,
            message: 'Access denied'
          });
        }

        // Check if quiz is active and within time limits
        if (!quiz.isActive) {
          return res.status(403).json({
            success: false,
            message: 'Quiz is not active'
          });
        }

        const now = new Date();
        if (quiz.startTime && new Date(quiz.startTime) > now) {
          return res.status(403).json({
            success: false,
            message: 'Quiz has not started yet'
          });
        }

        if (quiz.endTime && new Date(quiz.endTime) < now) {
          return res.status(403).json({
            success: false,
            message: 'Quiz has ended'
          });
        }
      }

      // Get questions
      const questions = await quiz.getQuestions();
      
      // Remove correct answers for students unless explicitly requested
      if (req.user.role === 'student' && !includeAnswers) {
        questions.forEach(question => {
          delete question.correctAnswer;
          delete question.explanation;
        });
      }

      quiz.questions = questions;

      // Get user's attempts if student
      if (req.user.role === 'student') {
        const attempts = await quiz.getAttempts(req.user.id);
        quiz.userAttempts = attempts;
        
        // Check if student has reached maximum attempts
        if (attempts.length >= quiz.maxAttempts) {
          quiz.canAttempt = false;
        } else {
          quiz.canAttempt = true;
        }
      }

      res.json({
        success: true,
        quiz: quiz
      });
    } catch (error) {
      console.error('Get quiz by ID error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }

  // Create new quiz
  static async createQuiz(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          message: 'Validation errors',
          errors: errors.array()
        });
      }

      if (req.user.role !== 'teacher' && req.user.role !== 'admin') {
        return res.status(403).json({
          success: false,
          message: 'Only teachers and admins can create quizzes'
        });
      }

      // Check if user has access to the subject
      if (req.user.role === 'teacher') {
        const subjectCheck = await query(
          'SELECT * FROM subjects WHERE id = $1 AND teacher_id = $2',
          [req.body.subjectId, req.user.id]
        );

        if (subjectCheck.rows.length === 0) {
          return res.status(403).json({
            success: false,
            message: 'Access denied'
          });
        }
      }

      const quizData = {
        ...req.body,
        createdBy: req.user.id
      };

      const quiz = await Quiz.create(quizData);

      res.status(201).json({
        success: true,
        message: 'Quiz created successfully',
        quiz: quiz
      });
    } catch (error) {
      console.error('Create quiz error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }

  // Update quiz
  static async updateQuiz(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          message: 'Validation errors',
          errors: errors.array()
        });
      }

      const { id } = req.params;
      const updates = req.body;

      // Check if quiz exists and user has permission
      const quiz = await Quiz.findById(id);
      if (!quiz) {
        return res.status(404).json({
          success: false,
          message: 'Quiz not found'
        });
      }

      if (quiz.createdBy !== req.user.id && req.user.role !== 'admin') {
        return res.status(403).json({
          success: false,
          message: 'Access denied'
        });
      }

      // Check if there are any attempts (prevent editing if quiz has been attempted)
      const attemptsCheck = await query(
        'SELECT COUNT(*) as count FROM quiz_attempts WHERE quiz_id = $1',
        [id]
      );

      if (parseInt(attemptsCheck.rows[0].count) > 0 && updates.questions) {
        return res.status(400).json({
          success: false,
          message: 'Cannot modify questions after quiz has been attempted'
        });
      }

      const updatedQuiz = await Quiz.update(id, updates);

      res.json({
        success: true,
        message: 'Quiz updated successfully',
        quiz: updatedQuiz
      });
    } catch (error) {
      console.error('Update quiz error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }

  // Delete quiz
  static async deleteQuiz(req, res) {
    try {
      const { id } = req.params;

      // Check if quiz exists and user has permission
      const quiz = await Quiz.findById(id);
      if (!quiz) {
        return res.status(404).json({
          success: false,
          message: 'Quiz not found'
        });
      }

      if (quiz.createdBy !== req.user.id && req.user.role !== 'admin') {
        return res.status(403).json({
          success: false,
          message: 'Access denied'
        });
      }

      // Check if there are any attempts
      const attemptsCheck = await query(
        'SELECT COUNT(*) as count FROM quiz_attempts WHERE quiz_id = $1',
        [id]
      );

      if (parseInt(attemptsCheck.rows[0].count) > 0) {
        return res.status(400).json({
          success: false,
          message: 'Cannot delete quiz that has been attempted'
        });
      }

      const deleted = await Quiz.delete(id);
      if (!deleted) {
        return res.status(404).json({
          success: false,
          message: 'Quiz not found'
        });
      }

      res.json({
        success: true,
        message: 'Quiz deleted successfully'
      });
    } catch (error) {
      console.error('Delete quiz error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }

  // Start quiz attempt
  static async startQuizAttempt(req, res) {
    try {
      const { id } = req.params;
      const studentId = req.user.id;

      // Check if quiz exists and is accessible
      const quiz = await Quiz.findById(id);
      if (!quiz) {
        return res.status(404).json({
          success: false,
          message: 'Quiz not found'
        });
      }

      // Check access permissions
      const enrollmentCheck = await query(
        'SELECT * FROM subject_enrollments WHERE subject_id = $1 AND student_id = $2',
        [quiz.subjectId, studentId]
      );

      if (enrollmentCheck.rows.length === 0) {
        return res.status(403).json({
          success: false,
          message: 'Access denied'
        });
      }

      // Check if quiz is active and within time limits
      if (!quiz.isActive) {
        return res.status(403).json({
          success: false,
          message: 'Quiz is not active'
        });
      }

      const now = new Date();
      if (quiz.startTime && new Date(quiz.startTime) > now) {
        return res.status(403).json({
          success: false,
          message: 'Quiz has not started yet'
        });
      }

      if (quiz.endTime && new Date(quiz.endTime) < now) {
        return res.status(403).json({
          success: false,
          message: 'Quiz has ended'
        });
      }

      // Check previous attempts
      const previousAttempts = await quiz.getAttempts(studentId);
      if (previousAttempts.length >= quiz.maxAttempts) {
        return res.status(403).json({
          success: false,
          message: 'Maximum attempts reached'
        });
      }

      // Check if there's an ongoing attempt
      const ongoingAttempt = previousAttempts.find(attempt => !attempt.is_completed);
      if (ongoingAttempt) {
        return res.json({
          success: true,
          message: 'Ongoing attempt found',
          attemptId: ongoingAttempt.id,
          startTime: ongoingAttempt.start_time
        });
      }

      // Create new attempt
      const attemptResult = await query(
        'INSERT INTO quiz_attempts (quiz_id, student_id, max_score) VALUES ($1, $2, $3) RETURNING *',
        [id, studentId, quiz.totalPoints]
      );

      const attempt = attemptResult.rows[0];

      res.json({
        success: true,
        message: 'Quiz attempt started',
        attemptId: attempt.id,
        startTime: attempt.start_time,
        timeLimit: quiz.timeLimit
      });
    } catch (error) {
      console.error('Start quiz attempt error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }

  // Submit quiz answers
  static async submitQuizAnswers(req, res) {
    try {
      const { id } = req.params;
      const { attemptId, answers } = req.body;
      const studentId = req.user.id;

      // Verify attempt belongs to user
      const attemptCheck = await query(
        'SELECT * FROM quiz_attempts WHERE id = $1 AND student_id = $2 AND quiz_id = $3',
        [attemptId, studentId, id]
      );

      if (attemptCheck.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'Attempt not found'
        });
      }

      const attempt = attemptCheck.rows[0];
      if (attempt.is_completed) {
        return res.status(400).json({
          success: false,
          message: 'Attempt already submitted'
        });
      }

      // Get quiz and questions
      const quiz = await Quiz.findById(id);
      const questions = await quiz.getQuestions();

      // Calculate score
      let totalScore = 0;
      let maxScore = 0;
      const gradedAnswers = {};

      for (const question of questions) {
        maxScore += question.points;
        const userAnswer = answers[question.id];
        
        if (userAnswer) {
          let isCorrect = false;
          
          if (question.questionType === 'multiple_choice' || question.questionType === 'true_false') {
            isCorrect = userAnswer.toLowerCase().trim() === question.correctAnswer.toLowerCase().trim();
          } else if (question.questionType === 'short_answer') {
            // Simple string comparison for short answers
            isCorrect = userAnswer.toLowerCase().trim() === question.correctAnswer.toLowerCase().trim();
          }
          
          if (isCorrect) {
            totalScore += question.points;
          }
          
          gradedAnswers[question.id] = {
            answer: userAnswer,
            correct: isCorrect,
            points: isCorrect ? question.points : 0
          };
        } else {
          gradedAnswers[question.id] = {
            answer: null,
            correct: false,
            points: 0
          };
        }
      }

      const percentage = maxScore > 0 ? (totalScore / maxScore) * 100 : 0;
      const timeSpent = Math.floor((new Date() - new Date(attempt.start_time)) / 1000 / 60); // in minutes

      // Update attempt
      await query(
        `UPDATE quiz_attempts 
         SET end_time = CURRENT_TIMESTAMP, total_score = $1, max_score = $2, 
             percentage = $3, time_spent = $4, is_completed = true, answers = $5
         WHERE id = $6`,
        [totalScore, maxScore, percentage, timeSpent, JSON.stringify(gradedAnswers), attemptId]
      );

      res.json({
        success: true,
        message: 'Quiz submitted successfully',
        result: {
          totalScore,
          maxScore,
          percentage: Math.round(percentage * 100) / 100,
          timeSpent,
          passed: percentage >= quiz.passingScore,
          gradedAnswers: quiz.showResults ? gradedAnswers : null
        }
      });
    } catch (error) {
      console.error('Submit quiz answers error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }

  // Get quiz attempts
  static async getQuizAttempts(req, res) {
    try {
      const { id } = req.params;
      const { studentId } = req.query;

      // Check if quiz exists and user has permission
      const quiz = await Quiz.findById(id);
      if (!quiz) {
        return res.status(404).json({
          success: false,
          message: 'Quiz not found'
        });
      }

      if (req.user.role === 'student') {
        // Students can only see their own attempts
        const attempts = await quiz.getAttempts(req.user.id);
        res.json({
          success: true,
          attempts: attempts
        });
      } else if (req.user.role === 'teacher' || req.user.role === 'admin') {
        // Teachers can see all attempts for their quizzes
        if (quiz.createdBy !== req.user.id && req.user.role !== 'admin') {
          return res.status(403).json({
            success: false,
            message: 'Access denied'
          });
        }

        const attempts = await quiz.getAttempts(studentId);
        res.json({
          success: true,
          attempts: attempts
        });
      }
    } catch (error) {
      console.error('Get quiz attempts error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }

  // Get student's available quizzes
  static async getStudentQuizzes(req, res) {
    try {
      const studentId = req.user.id;
      const quizzes = await Quiz.getStudentQuizzes(studentId);

      res.json({
        success: true,
        quizzes: quizzes
      });
    } catch (error) {
      console.error('Get student quizzes error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }

  // Generate quiz questions using AI
  static async generateQuestions(req, res) {
    try {
      const { topic, difficulty = 'medium', count = 5 } = req.body;

      if (req.user.role !== 'teacher' && req.user.role !== 'admin') {
        return res.status(403).json({
          success: false,
          message: 'Only teachers and admins can generate questions'
        });
      }

      const result = await AIService.generateQuizQuestions(topic, difficulty, parseInt(count));

      res.json({
        success: result.success,
        questions: result.questions || [],
        message: result.success ? 'Questions generated successfully' : 'Failed to generate questions'
      });
    } catch (error) {
      console.error('Generate questions error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }

  // Add question to quiz
  static async addQuestion(req, res) {
    try {
      const { id } = req.params;
      const questionData = req.body;

      // Check if quiz exists and user has permission
      const quiz = await Quiz.findById(id);
      if (!quiz) {
        return res.status(404).json({
          success: false,
          message: 'Quiz not found'
        });
      }

      if (quiz.createdBy !== req.user.id && req.user.role !== 'admin') {
        return res.status(403).json({
          success: false,
          message: 'Access denied'
        });
      }

      // Check if quiz has been attempted
      const attemptsCheck = await query(
        'SELECT COUNT(*) as count FROM quiz_attempts WHERE quiz_id = $1',
        [id]
      );

      if (parseInt(attemptsCheck.rows[0].count) > 0) {
        return res.status(400).json({
          success: false,
          message: 'Cannot add questions after quiz has been attempted'
        });
      }

      const question = await quiz.addQuestion(questionData);

      res.json({
        success: true,
        message: 'Question added successfully',
        question: question
      });
    } catch (error) {
      console.error('Add question error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }
}

export default QuizController;