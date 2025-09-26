import express from 'express';
import { body, param } from 'express-validator';
import UserController from '../controllers/UserController.js';
import { authenticateToken, requireRole, requireAdmin } from '../middleware/auth.js';
import { uploadMiddleware } from '../middleware/upload.js';

const router = express.Router();

// Validation rules
const updateProfileValidation = [
  body('name')
    .optional()
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Name must be between 2 and 100 characters'),
  body('bio')
    .optional()
    .isLength({ max: 500 })
    .withMessage('Bio cannot exceed 500 characters'),
  body('phone')
    .optional()
    .isMobilePhone()
    .withMessage('Please provide a valid phone number'),
  body('department')
    .optional()
    .isLength({ max: 100 })
    .withMessage('Department name cannot exceed 100 characters'),
  body('semester')
    .optional()
    .isInt({ min: 1, max: 12 })
    .withMessage('Semester must be between 1 and 12'),
];

const userIdValidation = [
  param('id')
    .isUUID()
    .withMessage('Invalid user ID format')
];

// Routes
router.get('/', authenticateToken, requireRole('admin', 'teacher'), UserController.getAllUsers);
router.get('/:id', authenticateToken, userIdValidation, UserController.getUserById);
router.put('/:id', authenticateToken, userIdValidation, updateProfileValidation, UserController.updateProfile);
router.post('/:id/profile-picture', 
  authenticateToken, 
  userIdValidation, 
  uploadMiddleware.single('profilePicture'), 
  UserController.uploadProfilePicture
);
router.delete('/:id', authenticateToken, userIdValidation, requireAdmin, UserController.deleteUser);
router.get('/:id/stats', authenticateToken, userIdValidation, UserController.getUserStats);
router.put('/:id/role', 
  authenticateToken, 
  userIdValidation, 
  requireAdmin,
  [body('role').isIn(['student', 'teacher', 'admin']).withMessage('Invalid role')],
  UserController.updateUserRole
);
router.get('/dashboard/data', authenticateToken, UserController.getDashboardData);

export default router;