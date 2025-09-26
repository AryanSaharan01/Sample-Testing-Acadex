import { validationResult } from 'express-validator';
import Subject from '../models/Subject.js';
import { query, transaction } from '../config/database.js';

class SubjectController {
  // Get all subjects
  static async getAllSubjects(req, res) {
    try {
      const {
        teacherId,
        department,
        semester,
        isActive,
        page = 1,
        limit = 20,
        search
      } = req.query;

      const filters = {};
      if (teacherId) filters.teacherId = teacherId;
      if (department) filters.department = department;
      if (semester) filters.semester = parseInt(semester);
      if (isActive !== undefined) filters.isActive = isActive === 'true';
      if (search) filters.search = search;

      filters.limit = parseInt(limit);
      filters.offset = (parseInt(page) - 1) * parseInt(limit);

      const subjects = await Subject.findAll(filters);

      // Get total count for pagination
      let countQuery = 'SELECT COUNT(*) as total FROM subjects WHERE 1=1';
      const countValues = [];
      let countParamCount = 1;

      if (teacherId) {
        countQuery += ` AND teacher_id = $${countParamCount}`;
        countValues.push(teacherId);
        countParamCount++;
      }

      if (department) {
        countQuery += ` AND department = $${countParamCount}`;
        countValues.push(department);
        countParamCount++;
      }

      if (isActive !== undefined) {
        countQuery += ` AND is_active = $${countParamCount}`;
        countValues.push(isActive === 'true');
        countParamCount++;
      }

      const countResult = await query(countQuery, countValues);
      const totalSubjects = parseInt(countResult.rows[0].total);

      res.json({
        success: true,
        subjects: subjects,
        pagination: {
          current_page: parseInt(page),
          per_page: parseInt(limit),
          total: totalSubjects,
          total_pages: Math.ceil(totalSubjects / parseInt(limit))
        }
      });
    } catch (error) {
      console.error('Get all subjects error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }

  // Get subject by ID
  static async getSubjectById(req, res) {
    try {
      const { id } = req.params;

      const subject = await Subject.findById(id);
      if (!subject) {
        return res.status(404).json({
          success: false,
          message: 'Subject not found'
        });
      }

      // Check if user has access to this subject
      if (req.user.role === 'student') {
        const enrollmentCheck = await query(
          'SELECT * FROM subject_enrollments WHERE subject_id = $1 AND student_id = $2',
          [id, req.user.id]
        );

        if (enrollmentCheck.rows.length === 0 && !subject.isActive) {
          return res.status(403).json({
            success: false,
            message: 'Access denied'
          });
        }
      }

      // Get subject resources
      const resourcesResult = await query(
        'SELECT * FROM resources WHERE subject_id = $1 ORDER BY created_at DESC',
        [id]
      );

      // Get enrolled students count
      const enrollmentCountResult = await query(
        'SELECT COUNT(*) as count FROM subject_enrollments WHERE subject_id = $1 AND status = $2',
        [id, 'enrolled']
      );

      subject.resources = resourcesResult.rows;
      subject.enrolledCount = parseInt(enrollmentCountResult.rows[0].count);

      // If user is enrolled, get enrollment details
      if (req.user.role === 'student') {
        const enrollmentResult = await query(
          'SELECT * FROM subject_enrollments WHERE subject_id = $1 AND student_id = $2',
          [id, req.user.id]
        );
        subject.userEnrollment = enrollmentResult.rows[0] || null;
      }

      res.json({
        success: true,
        subject: subject
      });
    } catch (error) {
      console.error('Get subject by ID error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }

  // Create new subject (Teacher/Admin only)
  static async createSubject(req, res) {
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
          message: 'Only teachers and admins can create subjects'
        });
      }

      const subjectData = {
        ...req.body,
        teacherId: req.user.id
      };

      // Check if subject code already exists
      const existingSubject = await query(
        'SELECT * FROM subjects WHERE code = $1',
        [subjectData.code]
      );

      if (existingSubject.rows.length > 0) {
        return res.status(400).json({
          success: false,
          message: 'Subject code already exists'
        });
      }

      const subject = await Subject.create(subjectData);

      res.status(201).json({
        success: true,
        message: 'Subject created successfully',
        subject: subject
      });
    } catch (error) {
      console.error('Create subject error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }

  // Update subject
  static async updateSubject(req, res) {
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

      // Check if subject exists and user has permission
      const subject = await Subject.findById(id);
      if (!subject) {
        return res.status(404).json({
          success: false,
          message: 'Subject not found'
        });
      }

      if (subject.teacherId !== req.user.id && req.user.role !== 'admin') {
        return res.status(403).json({
          success: false,
          message: 'Access denied'
        });
      }

      // Check if subject code is being updated and already exists
      if (updates.code && updates.code !== subject.code) {
        const existingSubject = await query(
          'SELECT * FROM subjects WHERE code = $1 AND id != $2',
          [updates.code, id]
        );

        if (existingSubject.rows.length > 0) {
          return res.status(400).json({
            success: false,
            message: 'Subject code already exists'
          });
        }
      }

      const updatedSubject = await Subject.update(id, updates);

      res.json({
        success: true,
        message: 'Subject updated successfully',
        subject: updatedSubject
      });
    } catch (error) {
      console.error('Update subject error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }

  // Delete subject
  static async deleteSubject(req, res) {
    try {
      const { id } = req.params;

      // Check if subject exists and user has permission
      const subject = await Subject.findById(id);
      if (!subject) {
        return res.status(404).json({
          success: false,
          message: 'Subject not found'
        });
      }

      if (subject.teacherId !== req.user.id && req.user.role !== 'admin') {
        return res.status(403).json({
          success: false,
          message: 'Access denied'
        });
      }

      // Check if there are active enrollments
      const enrollmentCheck = await query(
        'SELECT COUNT(*) as count FROM subject_enrollments WHERE subject_id = $1 AND status = $2',
        [id, 'enrolled']
      );

      if (parseInt(enrollmentCheck.rows[0].count) > 0) {
        return res.status(400).json({
          success: false,
          message: 'Cannot delete subject with active enrollments'
        });
      }

      const deleted = await Subject.delete(id);
      if (!deleted) {
        return res.status(404).json({
          success: false,
          message: 'Subject not found'
        });
      }

      res.json({
        success: true,
        message: 'Subject deleted successfully'
      });
    } catch (error) {
      console.error('Delete subject error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }

  // Enroll student in subject
  static async enrollStudent(req, res) {
    try {
      const { id } = req.params;
      const studentId = req.user.role === 'student' ? req.user.id : req.body.studentId;

      if (req.user.role === 'student' && req.user.id !== studentId) {
        return res.status(403).json({
          success: false,
          message: 'Students can only enroll themselves'
        });
      }

      try {
        const enrollment = await Subject.enrollStudent(id, studentId);
        
        res.json({
          success: true,
          message: 'Successfully enrolled in subject',
          enrollment: enrollment
        });
      } catch (enrollmentError) {
        res.status(400).json({
          success: false,
          message: enrollmentError.message
        });
      }
    } catch (error) {
      console.error('Enroll student error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }

  // Unenroll student from subject
  static async unenrollStudent(req, res) {
    try {
      const { id } = req.params;
      const studentId = req.user.role === 'student' ? req.user.id : req.body.studentId;

      if (req.user.role === 'student' && req.user.id !== studentId) {
        return res.status(403).json({
          success: false,
          message: 'Students can only unenroll themselves'
        });
      }

      const success = await Subject.unenrollStudent(id, studentId);
      
      if (!success) {
        return res.status(404).json({
          success: false,
          message: 'Enrollment not found'
        });
      }

      res.json({
        success: true,
        message: 'Successfully unenrolled from subject'
      });
    } catch (error) {
      console.error('Unenroll student error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }

  // Get enrolled students (Teacher/Admin only)
  static async getEnrolledStudents(req, res) {
    try {
      const { id } = req.params;

      // Check if subject exists and user has permission
      const subject = await Subject.findById(id);
      if (!subject) {
        return res.status(404).json({
          success: false,
          message: 'Subject not found'
        });
      }

      if (subject.teacherId !== req.user.id && req.user.role !== 'admin') {
        return res.status(403).json({
          success: false,
          message: 'Access denied'
        });
      }

      const students = await subject.getEnrolledStudents();

      res.json({
        success: true,
        students: students
      });
    } catch (error) {
      console.error('Get enrolled students error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }

  // Get student's enrolled subjects
  static async getStudentSubjects(req, res) {
    try {
      const studentId = req.user.id;
      const subjects = await Subject.getStudentSubjects(studentId);

      res.json({
        success: true,
        subjects: subjects
      });
    } catch (error) {
      console.error('Get student subjects error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }

  // Upload resource to subject
  static async uploadResource(req, res) {
    try {
      const { id } = req.params;
      const { title, description, type, url } = req.body;

      // Check if subject exists and user has permission
      const subject = await Subject.findById(id);
      if (!subject) {
        return res.status(404).json({
          success: false,
          message: 'Subject not found'
        });
      }

      if (subject.teacherId !== req.user.id && req.user.role !== 'admin') {
        return res.status(403).json({
          success: false,
          message: 'Access denied'
        });
      }

      let filePath = null;
      let fileSize = null;

      if (req.file) {
        filePath = `/uploads/resources/${req.file.filename}`;
        fileSize = req.file.size;
      }

      const resourceResult = await query(
        `INSERT INTO resources (subject_id, title, description, type, file_path, file_size, url, uploaded_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
        [id, title, description, type, filePath, fileSize, url || null, req.user.id]
      );

      res.json({
        success: true,
        message: 'Resource uploaded successfully',
        resource: resourceResult.rows[0]
      });
    } catch (error) {
      console.error('Upload resource error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }

  // Get subject resources
  static async getSubjectResources(req, res) {
    try {
      const { id } = req.params;

      // Check if user has access to this subject
      if (req.user.role === 'student') {
        const enrollmentCheck = await query(
          'SELECT * FROM subject_enrollments WHERE subject_id = $1 AND student_id = $2',
          [id, req.user.id]
        );

        if (enrollmentCheck.rows.length === 0) {
          return res.status(403).json({
            success: false,
            message: 'Access denied'
          });
        }
      } else if (req.user.role === 'teacher') {
        const subject = await Subject.findById(id);
        if (!subject || (subject.teacherId !== req.user.id && req.user.role !== 'admin')) {
          return res.status(403).json({
            success: false,
            message: 'Access denied'
          });
        }
      }

      const resourcesResult = await query(
        `SELECT r.*, u.name as uploaded_by_name 
         FROM resources r 
         JOIN users u ON r.uploaded_by = u.id
         WHERE r.subject_id = $1 
         ORDER BY r.created_at DESC`,
        [id]
      );

      res.json({
        success: true,
        resources: resourcesResult.rows
      });
    } catch (error) {
      console.error('Get subject resources error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }

  // Delete resource
  static async deleteResource(req, res) {
    try {
      const { id, resourceId } = req.params;

      // Check if subject exists and user has permission
      const subject = await Subject.findById(id);
      if (!subject) {
        return res.status(404).json({
          success: false,
          message: 'Subject not found'
        });
      }

      if (subject.teacherId !== req.user.id && req.user.role !== 'admin') {
        return res.status(403).json({
          success: false,
          message: 'Access denied'
        });
      }

      const deleteResult = await query(
        'DELETE FROM resources WHERE id = $1 AND subject_id = $2 RETURNING *',
        [resourceId, id]
      );

      if (deleteResult.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'Resource not found'
        });
      }

      res.json({
        success: true,
        message: 'Resource deleted successfully'
      });
    } catch (error) {
      console.error('Delete resource error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }
}

export default SubjectController;