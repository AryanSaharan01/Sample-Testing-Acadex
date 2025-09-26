import { validationResult } from 'express-validator';
import { query } from '../config/database.js';
import AIService from '../services/aiService.js';

class CodingController {
  // Get all coding problems
  static async getProblems(req, res) {
    try {
      const {
        difficulty,
        tags,
        subject_id,
        page = 1,
        limit = 20,
        search
      } = req.query;

      let queryText = `
        SELECT cp.*, u.name as created_by_name,
               s.name as subject_name,
               ps.total_submissions,
               ps.accepted_submissions,
               ps.acceptance_rate
        FROM coding_problems cp
        LEFT JOIN users u ON cp.created_by = u.id
        LEFT JOIN subjects s ON cp.subject_id = s.id
        LEFT JOIN problem_statistics ps ON cp.id = ps.problem_id
        WHERE cp.is_active = true
      `;

      const values = [];
      let paramCount = 1;

      if (difficulty) {
        queryText += ` AND cp.difficulty = $${paramCount}`;
        values.push(difficulty);
        paramCount++;
      }

      if (subject_id) {
        queryText += ` AND cp.subject_id = $${paramCount}`;
        values.push(subject_id);
        paramCount++;
      }

      if (search) {
        queryText += ` AND (cp.title ILIKE $${paramCount} OR cp.description ILIKE $${paramCount})`;
        values.push(`%${search}%`);
        paramCount++;
      }

      if (tags && Array.isArray(tags)) {
        queryText += ` AND cp.tags && $${paramCount}`;
        values.push(tags);
        paramCount++;
      }

      queryText += ` ORDER BY cp.created_at DESC`;

      const offset = (parseInt(page) - 1) * parseInt(limit);
      queryText += ` LIMIT $${paramCount} OFFSET $${paramCount + 1}`;
      values.push(parseInt(limit), offset);

      const result = await query(queryText, values);

      // Get total count for pagination
      let countQuery = `
        SELECT COUNT(*) as total
        FROM coding_problems cp
        WHERE cp.is_active = true
      `;
      const countValues = [];
      let countParamCount = 1;

      if (difficulty) {
        countQuery += ` AND cp.difficulty = $${countParamCount}`;
        countValues.push(difficulty);
        countParamCount++;
      }

      if (subject_id) {
        countQuery += ` AND cp.subject_id = $${countParamCount}`;
        countValues.push(subject_id);
        countParamCount++;
      }

      if (search) {
        countQuery += ` AND (cp.title ILIKE $${countParamCount} OR cp.description ILIKE $${countParamCount})`;
        countValues.push(`%${search}%`);
        countParamCount++;
      }

      const countResult = await query(countQuery, countValues);
      const totalProblems = parseInt(countResult.rows[0].total);

      res.json({
        success: true,
        problems: result.rows,
        pagination: {
          current_page: parseInt(page),
          per_page: parseInt(limit),
          total: totalProblems,
          total_pages: Math.ceil(totalProblems / parseInt(limit))
        }
      });
    } catch (error) {
      console.error('Get coding problems error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }

  // Get single coding problem
  static async getProblem(req, res) {
    try {
      const { id } = req.params;

      const result = await query(
        `SELECT cp.*, u.name as created_by_name,
                s.name as subject_name,
                ps.total_submissions,
                ps.accepted_submissions,
                ps.acceptance_rate
         FROM coding_problems cp
         LEFT JOIN users u ON cp.created_by = u.id
         LEFT JOIN subjects s ON cp.subject_id = s.id
         LEFT JOIN problem_statistics ps ON cp.id = ps.problem_id
         WHERE cp.id = $1 AND cp.is_active = true`,
        [id]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'Problem not found'
        });
      }

      const problem = result.rows[0];

      // Get sample test cases
      const testCasesResult = await query(
        'SELECT * FROM test_cases WHERE problem_id = $1 AND is_sample = true ORDER BY created_at',
        [id]
      );

      problem.examples = testCasesResult.rows;

      // Get user's previous submissions if authenticated
      if (req.user) {
        const submissionsResult = await query(
          'SELECT * FROM coding_submissions WHERE problem_id = $1 AND user_id = $2 ORDER BY submitted_at DESC LIMIT 5',
          [id, req.user.id]
        );
        problem.userSubmissions = submissionsResult.rows;
      }

      res.json({
        success: true,
        problem: problem
      });
    } catch (error) {
      console.error('Get coding problem error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }

  // Submit code solution
  static async submitSolution(req, res) {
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
      const { code, language } = req.body;
      const userId = req.user.id;

      // Check if problem exists
      const problemResult = await query(
        'SELECT * FROM coding_problems WHERE id = $1 AND is_active = true',
        [id]
      );

      if (problemResult.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'Problem not found'
        });
      }

      const problem = problemResult.rows[0];

      // Create submission record
      const submissionResult = await query(
        `INSERT INTO coding_submissions (problem_id, user_id, code, language, status)
         VALUES ($1, $2, $3, $4, 'pending') RETURNING *`,
        [id, userId, code, language]
      );

      const submission = submissionResult.rows[0];

      try {
        // Get test cases
        const testCasesResult = await query(
          'SELECT * FROM test_cases WHERE problem_id = $1 AND is_active = true ORDER BY created_at',
          [id]
        );

        const testCases = testCasesResult.rows;
        let passedTestCases = 0;
        let totalTestCases = testCases.length;
        let finalStatus = 'accepted';
        let executionTime = 0;
        let memoryUsed = 0;
        let errorMessage = '';

        // Run code against test cases
        for (const testCase of testCases) {
          const executionResult = await AIService.executeCode(code, language, testCase.input);
          
          if (!executionResult.success) {
            finalStatus = 'runtime_error';
            errorMessage = executionResult.error;
            break;
          }

          executionTime = Math.max(executionTime, executionResult.executionTime || 0);
          memoryUsed = Math.max(memoryUsed, executionResult.memoryUsed || 0);

          // Check if output matches expected
          const output = executionResult.output?.trim();
          const expectedOutput = testCase.expected_output?.trim();

          if (output === expectedOutput) {
            passedTestCases++;
          } else {
            finalStatus = 'wrong_answer';
          }
        }

        // Update submission with results
        await query(
          `UPDATE coding_submissions 
           SET status = $1, execution_time = $2, memory_used = $3, 
               test_cases_passed = $4, total_test_cases = $5, error_message = $6
           WHERE id = $7`,
          [finalStatus, executionTime, memoryUsed, passedTestCases, totalTestCases, errorMessage, submission.id]
        );

        // Update problem statistics
        await query(
          `INSERT INTO problem_statistics (problem_id, total_submissions, accepted_submissions)
           VALUES ($1, 1, $2)
           ON CONFLICT (problem_id) DO UPDATE SET
           total_submissions = problem_statistics.total_submissions + 1,
           accepted_submissions = problem_statistics.accepted_submissions + $2,
           acceptance_rate = ROUND((problem_statistics.accepted_submissions + $2) * 100.0 / (problem_statistics.total_submissions + 1), 2)`,
          [id, finalStatus === 'accepted' ? 1 : 0]
        );

        res.json({
          success: true,
          message: 'Code submitted successfully',
          submission: {
            id: submission.id,
            status: finalStatus,
            execution_time: executionTime,
            memory_used: memoryUsed,
            test_cases_passed: passedTestCases,
            total_test_cases: totalTestCases,
            error_message: errorMessage
          }
        });

      } catch (executionError) {
        console.error('Code execution error:', executionError);
        
        // Update submission with compilation error
        await query(
          'UPDATE coding_submissions SET status = $1, error_message = $2 WHERE id = $3',
          ['compilation_error', 'Failed to execute code', submission.id]
        );

        res.json({
          success: true,
          message: 'Code submitted but execution failed',
          submission: {
            id: submission.id,
            status: 'compilation_error',
            error_message: 'Failed to execute code'
          }
        });
      }

    } catch (error) {
      console.error('Submit solution error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }

  // Get user submissions
  static async getUserSubmissions(req, res) {
    try {
      const { problemId } = req.params;
      const userId = req.user.id;
      const { page = 1, limit = 10 } = req.query;

      let queryText = `
        SELECT cs.*, cp.title as problem_title
        FROM coding_submissions cs
        JOIN coding_problems cp ON cs.problem_id = cp.id
        WHERE cs.user_id = $1
      `;
      const values = [userId];
      let paramCount = 2;

      if (problemId) {
        queryText += ` AND cs.problem_id = $${paramCount}`;
        values.push(problemId);
        paramCount++;
      }

      queryText += ' ORDER BY cs.submitted_at DESC';

      const offset = (parseInt(page) - 1) * parseInt(limit);
      queryText += ` LIMIT $${paramCount} OFFSET $${paramCount + 1}`;
      values.push(parseInt(limit), offset);

      const result = await query(queryText, values);

      res.json({
        success: true,
        submissions: result.rows
      });
    } catch (error) {
      console.error('Get user submissions error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }

  // Run code (for testing without submitting)
  static async runCode(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          message: 'Validation errors',
          errors: errors.array()
        });
      }

      const { code, language, input = '' } = req.body;

      const result = await AIService.executeCode(code, language, input);

      res.json({
        success: true,
        result: result
      });
    } catch (error) {
      console.error('Run code error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }

  // Get coding statistics for user
  static async getUserStats(req, res) {
    try {
      const userId = req.user.id;

      const statsResult = await query(`
        SELECT 
          COUNT(*) as total_submissions,
          COUNT(CASE WHEN status = 'accepted' THEN 1 END) as accepted_submissions,
          COUNT(DISTINCT problem_id) as problems_attempted,
          COUNT(CASE WHEN status = 'accepted' THEN problem_id END) as problems_solved,
          AVG(CASE WHEN status = 'accepted' THEN execution_time END) as avg_execution_time
        FROM coding_submissions 
        WHERE user_id = $1
      `, [userId]);

      const difficultyStatsResult = await query(`
        SELECT 
          cp.difficulty,
          COUNT(*) as total_submissions,
          COUNT(CASE WHEN cs.status = 'accepted' THEN 1 END) as accepted_submissions
        FROM coding_submissions cs
        JOIN coding_problems cp ON cs.problem_id = cp.id
        WHERE cs.user_id = $1
        GROUP BY cp.difficulty
      `, [userId]);

      const languageStatsResult = await query(`
        SELECT 
          language,
          COUNT(*) as submissions,
          COUNT(CASE WHEN status = 'accepted' THEN 1 END) as accepted
        FROM coding_submissions 
        WHERE user_id = $1
        GROUP BY language
        ORDER BY submissions DESC
      `, [userId]);

      res.json({
        success: true,
        stats: {
          overall: statsResult.rows[0],
          by_difficulty: difficultyStatsResult.rows,
          by_language: languageStatsResult.rows
        }
      });
    } catch (error) {
      console.error('Get user stats error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }
}

export default CodingController;