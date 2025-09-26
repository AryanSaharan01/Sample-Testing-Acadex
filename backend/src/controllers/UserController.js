import { validationResult } from 'express-validator';
import User from '../models/User.js';
import { query } from '../config/database.js';

class UserController {
  // Get all users (Admin/Teacher only)
  static async getAllUsers(req, res) {
    try {
      const { role, department, status, page = 1, limit = 20 } = req.query;
      
      const filters = {};
      if (role) filters.role = role;
      if (department) filters.department = department;
      if (status) filters.status = status;
      
      filters.limit = parseInt(limit);
      filters.offset = (parseInt(page) - 1) * parseInt(limit);

      const users = await User.findAll(filters);
      
      // Get total count for pagination
      const countResult = await query('SELECT COUNT(*) as total FROM users WHERE 1=1');
      const totalUsers = parseInt(countResult.rows[0].total);

      res.json({
        success: true,
        users: users.map(user => user.toJSON()),
        pagination: {
          current_page: parseInt(page),
          per_page: parseInt(limit),
          total: totalUsers,
          total_pages: Math.ceil(totalUsers / parseInt(limit))
        }
      });
    } catch (error) {
      console.error('Get all users error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }

  // Get user by ID
  static async getUserById(req, res) {
    try {
      const { id } = req.params;
      
      const user = await User.findById(id);
      if (!user) {
        return res.status(404).json({
          success: false,
          message: 'User not found'
        });
      }

      // Check if user can access this profile
      if (req.user.id !== id && req.user.role !== 'admin' && req.user.role !== 'teacher') {
        return res.status(403).json({
          success: false,
          message: 'Access denied'
        });
      }

      res.json({
        success: true,
        user: user.toJSON()
      });
    } catch (error) {
      console.error('Get user by ID error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }

  // Update user profile
  static async updateProfile(req, res) {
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

      // Check if user can update this profile
      if (req.user.id !== id && req.user.role !== 'admin') {
        return res.status(403).json({
          success: false,
          message: 'Access denied'
        });
      }

      // Remove sensitive fields from updates
      delete updates.password;
      delete updates.role; // Only admin can change roles
      delete updates.email; // Email changes need verification

      const updatedUser = await User.update(id, updates);
      if (!updatedUser) {
        return res.status(404).json({
          success: false,
          message: 'User not found'
        });
      }

      res.json({
        success: true,
        message: 'Profile updated successfully',
        user: updatedUser.toJSON()
      });
    } catch (error) {
      console.error('Update profile error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }

  // Upload profile picture
  static async uploadProfilePicture(req, res) {
    try {
      const { id } = req.params;
      
      // Check if user can update this profile
      if (req.user.id !== id && req.user.role !== 'admin') {
        return res.status(403).json({
          success: false,
          message: 'Access denied'
        });
      }

      if (!req.file) {
        return res.status(400).json({
          success: false,
          message: 'No file uploaded'
        });
      }

      const profilePicturePath = `/uploads/profiles/${req.file.filename}`;
      
      const updatedUser = await User.update(id, {
        profilePicture: profilePicturePath
      });

      if (!updatedUser) {
        return res.status(404).json({
          success: false,
          message: 'User not found'
        });
      }

      res.json({
        success: true,
        message: 'Profile picture updated successfully',
        profilePicture: profilePicturePath
      });
    } catch (error) {
      console.error('Upload profile picture error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }

  // Delete user (Admin only)
  static async deleteUser(req, res) {
    try {
      const { id } = req.params;

      if (req.user.role !== 'admin') {
        return res.status(403).json({
          success: false,
          message: 'Only admin can delete users'
        });
      }

      if (req.user.id === id) {
        return res.status(400).json({
          success: false,
          message: 'Cannot delete your own account'
        });
      }

      const deleted = await User.delete(id);
      if (!deleted) {
        return res.status(404).json({
          success: false,
          message: 'User not found'
        });
      }

      res.json({
        success: true,
        message: 'User deleted successfully'
      });
    } catch (error) {
      console.error('Delete user error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }

  // Get user statistics
  static async getUserStats(req, res) {
    try {
      const { id } = req.params;
      
      // Check access permissions
      if (req.user.id !== id && req.user.role !== 'admin' && req.user.role !== 'teacher') {
        return res.status(403).json({
          success: false,
          message: 'Access denied'
        });
      }

      const user = await User.findById(id);
      if (!user) {
        return res.status(404).json({
          success: false,
          message: 'User not found'
        });
      }

      let stats = {};

      if (user.role === 'student') {
        // Get student statistics
        const statsQuery = await query(`
          SELECT 
            (SELECT COUNT(*) FROM subject_enrollments WHERE student_id = $1) as enrolled_subjects,
            (SELECT COUNT(*) FROM quiz_attempts WHERE student_id = $1) as quiz_attempts,
            (SELECT COUNT(*) FROM quiz_attempts WHERE student_id = $1 AND is_completed = true) as completed_quizzes,
            (SELECT AVG(percentage) FROM quiz_attempts WHERE student_id = $1 AND is_completed = true) as avg_quiz_score,
            (SELECT COUNT(*) FROM coding_submissions WHERE user_id = $1) as coding_submissions,
            (SELECT COUNT(*) FROM coding_submissions WHERE user_id = $1 AND status = 'accepted') as accepted_solutions
        `, [id]);

        stats = statsQuery.rows[0];
        stats.avg_quiz_score = parseFloat(stats.avg_quiz_score) || 0;
      } else if (user.role === 'teacher') {
        // Get teacher statistics
        const statsQuery = await query(`
          SELECT 
            (SELECT COUNT(*) FROM subjects WHERE teacher_id = $1) as created_subjects,
            (SELECT COUNT(*) FROM quizzes WHERE created_by = $1) as created_quizzes,
            (SELECT COUNT(DISTINCT se.student_id) FROM subjects s 
             JOIN subject_enrollments se ON s.id = se.subject_id 
             WHERE s.teacher_id = $1) as total_students,
            (SELECT COUNT(*) FROM quiz_attempts qa 
             JOIN quizzes q ON qa.quiz_id = q.id 
             WHERE q.created_by = $1) as total_quiz_attempts
        `, [id]);

        stats = statsQuery.rows[0];
      }

      res.json({
        success: true,
        stats: stats
      });
    } catch (error) {
      console.error('Get user stats error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }

  // Update user role (Admin only)
  static async updateUserRole(req, res) {
    try {
      const { id } = req.params;
      const { role } = req.body;

      if (req.user.role !== 'admin') {
        return res.status(403).json({
          success: false,
          message: 'Only admin can change user roles'
        });
      }

      if (!['student', 'teacher', 'admin'].includes(role)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid role'
        });
      }

      const updatedUser = await User.update(id, { role });
      if (!updatedUser) {
        return res.status(404).json({
          success: false,
          message: 'User not found'
        });
      }

      res.json({
        success: true,
        message: 'User role updated successfully',
        user: updatedUser.toJSON()
      });
    } catch (error) {
      console.error('Update user role error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }

  // Get user dashboard data
  static async getDashboardData(req, res) {
    try {
      const userId = req.user.id;
      const userRole = req.user.role;

      let dashboardData = {};

      if (userRole === 'student') {
        // Student dashboard data
        const enrolledSubjects = await query(`
          SELECT s.*, u.name as teacher_name 
          FROM subjects s 
          JOIN users u ON s.teacher_id = u.id
          JOIN subject_enrollments se ON s.id = se.subject_id
          WHERE se.student_id = $1 AND se.status = 'enrolled'
          ORDER BY s.name
        `, [userId]);

        const upcomingQuizzes = await query(`
          SELECT q.*, s.name as subject_name
          FROM quizzes q
          JOIN subjects s ON q.subject_id = s.id
          JOIN subject_enrollments se ON s.id = se.subject_id
          WHERE se.student_id = $1 AND q.is_active = true
          AND (q.end_time IS NULL OR q.end_time > NOW())
          ORDER BY q.start_time ASC
          LIMIT 5
        `, [userId]);

        const recentScores = await query(`
          SELECT qa.*, q.title as quiz_title, s.name as subject_name
          FROM quiz_attempts qa
          JOIN quizzes q ON qa.quiz_id = q.id
          JOIN subjects s ON q.subject_id = s.id
          WHERE qa.student_id = $1 AND qa.is_completed = true
          ORDER BY qa.end_time DESC
          LIMIT 5
        `, [userId]);

        dashboardData = {
          enrolledSubjects: enrolledSubjects.rows,
          upcomingQuizzes: upcomingQuizzes.rows,
          recentScores: recentScores.rows
        };
      } else if (userRole === 'teacher') {
        // Teacher dashboard data
        const mySubjects = await query(`
          SELECT s.*, 
                 (SELECT COUNT(*) FROM subject_enrollments se WHERE se.subject_id = s.id) as student_count
          FROM subjects s 
          WHERE s.teacher_id = $1
          ORDER BY s.name
        `, [userId]);

        const myQuizzes = await query(`
          SELECT q.*, s.name as subject_name,
                 (SELECT COUNT(*) FROM quiz_attempts qa WHERE qa.quiz_id = q.id) as attempt_count
          FROM quizzes q
          JOIN subjects s ON q.subject_id = s.id
          WHERE q.created_by = $1
          ORDER BY q.created_at DESC
          LIMIT 5
        `, [userId]);

        const recentSubmissions = await query(`
          SELECT qa.*, q.title as quiz_title, u.name as student_name, s.name as subject_name
          FROM quiz_attempts qa
          JOIN quizzes q ON qa.quiz_id = q.id
          JOIN users u ON qa.student_id = u.id
          JOIN subjects s ON q.subject_id = s.id
          WHERE q.created_by = $1 AND qa.is_completed = true
          ORDER BY qa.end_time DESC
          LIMIT 10
        `, [userId]);

        dashboardData = {
          mySubjects: mySubjects.rows,
          myQuizzes: myQuizzes.rows,
          recentSubmissions: recentSubmissions.rows
        };
      }

      res.json({
        success: true,
        data: dashboardData
      });
    } catch (error) {
      console.error('Get dashboard data error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }
}

export default UserController;