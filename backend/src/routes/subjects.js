import express from 'express';
import { body, param } from 'express-validator';
import SubjectController from '../controllers/SubjectController.js';
import { authenticateToken, requireRole, requireTeacherOrAdmin } from '../middleware/auth.js';
import { uploadMiddleware } from '../middleware/upload.js';

const router = express.Router();

// Validation rules
const createSubjectValidation = [
  body('name')
    .trim()
    .isLength({ min: 2, max: 255 })
    .withMessage('Subject name must be between 2 and 255 characters'),
  body('code')
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('Subject code must be between 2 and 50 characters'),
  body('description')
    .optional()
    .isLength({ max: 1000 })
    .withMessage('Description cannot exceed 1000 characters'),
  body('department')
    .optional()
    .isLength({ max: 100 })
    .withMessage('Department name cannot exceed 100 characters'),
  body('semester')
    .optional()
    .isInt({ min: 1, max: 12 })
    .withMessage('Semester must be between 1 and 12'),
  body('credits')
    .optional()
    .isInt({ min: 1, max: 10 })
    .withMessage('Credits must be between 1 and 10'),
  body('maxStudents')
    .optional()
    .isInt({ min: 1, max: 200 })
    .withMessage('Maximum students must be between 1 and 200'),
];

const updateSubjectValidation = [
  body('name')
    .optional()
    .trim()
    .isLength({ min: 2, max: 255 })
    .withMessage('Subject name must be between 2 and 255 characters'),
  body('code')
    .optional()
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('Subject code must be between 2 and 50 characters'),
  body('description')
    .optional()
    .isLength({ max: 1000 })
    .withMessage('Description cannot exceed 1000 characters'),
  body('department')
    .optional()
    .isLength({ max: 100 })
    .withMessage('Department name cannot exceed 100 characters'),
  body('semester')
    .optional()
    .isInt({ min: 1, max: 12 })
    .withMessage('Semester must be between 1 and 12'),
  body('credits')
    .optional()
    .isInt({ min: 1, max: 10 })
    .withMessage('Credits must be between 1 and 10'),
  body('maxStudents')
    .optional()
    .isInt({ min: 1, max: 200 })
    .withMessage('Maximum students must be between 1 and 200'),
];

const subjectIdValidation = [
  param('id')
    .isUUID()
    .withMessage('Invalid subject ID format')
];

const resourceValidation = [
  body('title')
    .trim()
    .isLength({ min: 1, max: 255 })
    .withMessage('Resource title is required and must not exceed 255 characters'),
  body('description')
    .optional()
    .isLength({ max: 1000 })
    .withMessage('Description cannot exceed 1000 characters'),
  body('type')
    .isIn(['pdf', 'video', 'link', 'document', 'image', 'other'])
    .withMessage('Invalid resource type'),
  body('url')
    .optional()
    .isURL()
    .withMessage('Invalid URL format'),
];

// Routes

// Get all subjects
router.get('/', authenticateToken, SubjectController.getAllSubjects);

// Get subject by ID
router.get('/:id', authenticateToken, subjectIdValidation, SubjectController.getSubjectById);

// Create new subject (Teachers and Admins only)
router.post('/', 
  authenticateToken, 
  requireTeacherOrAdmin, 
  createSubjectValidation, 
  SubjectController.createSubject
);

// Update subject
router.put('/:id', 
  authenticateToken, 
  subjectIdValidation, 
  updateSubjectValidation, 
  SubjectController.updateSubject
);

// Delete subject
router.delete('/:id', 
  authenticateToken, 
  subjectIdValidation, 
  SubjectController.deleteSubject
);

// Student enrollment routes
router.post('/:id/enroll', 
  authenticateToken, 
  subjectIdValidation, 
  SubjectController.enrollStudent
);

router.delete('/:id/enroll', 
  authenticateToken, 
  subjectIdValidation, 
  SubjectController.unenrollStudent
);

// Get enrolled students (Teachers and Admins only)
router.get('/:id/students', 
  authenticateToken, 
  subjectIdValidation, 
  SubjectController.getEnrolledStudents
);

// Get student's enrolled subjects
router.get('/student/enrolled', 
  authenticateToken, 
  requireRole('student'), 
  SubjectController.getStudentSubjects
);

// Resource management routes
router.post('/:id/resources', 
  authenticateToken, 
  subjectIdValidation, 
  uploadMiddleware.single('file'),
  resourceValidation,
  SubjectController.uploadResource
);

router.get('/:id/resources', 
  authenticateToken, 
  subjectIdValidation, 
  SubjectController.getSubjectResources
);

router.delete('/:id/resources/:resourceId', 
  authenticateToken, 
  [
    param('id').isUUID().withMessage('Invalid subject ID format'),
    param('resourceId').isUUID().withMessage('Invalid resource ID format')
  ],
  SubjectController.deleteResource
);

export default router;