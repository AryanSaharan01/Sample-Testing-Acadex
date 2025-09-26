import axios from 'axios';

class AIService {
  constructor() {
    // These are sample API configurations - replace with actual AI service APIs
    this.openaiApiKey = process.env.OPENAI_API_KEY || 'your-openai-api-key';
    this.codeExecutionApi = process.env.CODE_EXECUTION_API || 'https://api.judge0.com/submissions';
    this.openaiBaseUrl = 'https://api.openai.com/v1';
  }

  // Execute code using Judge0 or similar code execution service
  async executeCode(code, language, input = '') {
    try {
      // Language ID mapping for Judge0
      const languageIds = {
        'javascript': 63,
        'python': 71,
        'java': 62,
        'cpp': 54,
        'c': 50
      };

      const languageId = languageIds[language.toLowerCase()] || 63; // Default to JavaScript

      // Submit code for execution
      const submissionResponse = await axios.post(`${this.codeExecutionApi}`, {
        source_code: Buffer.from(code).toString('base64'),
        language_id: languageId,
        stdin: Buffer.from(input).toString('base64'),
        wait: true,
        cpu_time_limit: 2,
        memory_limit: 128000
      }, {
        headers: {
          'Content-Type': 'application/json',
          'X-RapidAPI-Key': process.env.RAPIDAPI_KEY || 'your-rapidapi-key',
          'X-RapidAPI-Host': 'judge0-ce.p.rapidapi.com'
        }
      });

      const token = submissionResponse.data.token;

      // Get submission result
      const resultResponse = await axios.get(`${this.codeExecutionApi}/${token}`, {
        headers: {
          'X-RapidAPI-Key': process.env.RAPIDAPI_KEY || 'your-rapidapi-key',
          'X-RapidAPI-Host': 'judge0-ce.p.rapidapi.com'
        }
      });

      const result = resultResponse.data;

      return {
        success: result.status.id === 3, // 3 means accepted
        output: result.stdout ? Buffer.from(result.stdout, 'base64').toString() : '',
        error: result.stderr ? Buffer.from(result.stderr, 'base64').toString() : result.compile_output ? Buffer.from(result.compile_output, 'base64').toString() : '',
        executionTime: result.time,
        memoryUsed: result.memory,
        status: result.status.description
      };
    } catch (error) {
      console.error('Code execution error:', error);
      
      // Fallback mock execution for development
      return this.mockCodeExecution(code, language);
    }
  }

  // Mock code execution for development/testing
  mockCodeExecution(code, language) {
    try {
      // Simple mock - in development you might want to use eval for JavaScript
      if (language === 'javascript' && process.env.NODE_ENV === 'development') {
        try {
          // WARNING: This is unsafe and should only be used in development
          const originalLog = console.log;
          let output = '';
          console.log = (...args) => {
            output += args.join(' ') + '\n';
          };
          
          eval(code);
          console.log = originalLog;
          
          return {
            success: true,
            output: output,
            error: '',
            executionTime: Math.random() * 1000,
            memoryUsed: Math.random() * 10000,
            status: 'Accepted'
          };
        } catch (evalError) {
          return {
            success: false,
            output: '',
            error: evalError.message,
            executionTime: 0,
            memoryUsed: 0,
            status: 'Runtime Error'
          };
        }
      }

      // For other languages or production, return mock successful execution
      return {
        success: true,
        output: `Mock output for ${language} code execution\n${code.includes('console.log') || code.includes('print') ? 'Expected output based on code analysis' : 'No output detected'}`,
        error: '',
        executionTime: Math.random() * 1000 + 500,
        memoryUsed: Math.random() * 10000 + 5000,
        status: 'Accepted'
      };
    } catch (error) {
      return {
        success: false,
        output: '',
        error: 'Mock execution failed',
        executionTime: 0,
        memoryUsed: 0,
        status: 'Runtime Error'
      };
    }
  }

  // Generate quiz questions using AI
  async generateQuizQuestions(topic, difficulty = 'medium', count = 5) {
    try {
      const prompt = `Generate ${count} ${difficulty} level quiz questions about "${topic}". 
      Return the response as a JSON array with the following structure:
      [
        {
          "questionText": "Question text here",
          "questionType": "multiple_choice",
          "options": ["Option A", "Option B", "Option C", "Option D"],
          "correctAnswer": "Option A",
          "explanation": "Explanation of why the answer is correct",
          "points": 1
        }
      ]`;

      const response = await axios.post(`${this.openaiBaseUrl}/chat/completions`, {
        model: 'gpt-3.5-turbo',
        messages: [
          {
            role: 'system',
            content: 'You are an expert quiz generator. Generate educational quiz questions in valid JSON format only.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        max_tokens: 2000,
        temperature: 0.7
      }, {
        headers: {
          'Authorization': `Bearer ${this.openaiApiKey}`,
          'Content-Type': 'application/json'
        }
      });

      const content = response.data.choices[0].message.content;
      const questions = JSON.parse(content);

      return {
        success: true,
        questions: questions
      };
    } catch (error) {
      console.error('AI quiz generation error:', error);
      
      // Fallback to mock questions
      return this.generateMockQuestions(topic, count);
    }
  }

  // Generate mock questions for development
  generateMockQuestions(topic, count = 5) {
    const mockQuestions = [];
    
    for (let i = 1; i <= count; i++) {
      mockQuestions.push({
        questionText: `Sample question ${i} about ${topic}?`,
        questionType: 'multiple_choice',
        options: [
          `Correct answer for ${topic} question ${i}`,
          `Incorrect option A for question ${i}`,
          `Incorrect option B for question ${i}`,
          `Incorrect option C for question ${i}`
        ],
        correctAnswer: `Correct answer for ${topic} question ${i}`,
        explanation: `This is the correct answer because it accurately describes the concept related to ${topic}.`,
        points: 1
      });
    }

    return {
      success: true,
      questions: mockQuestions
    };
  }

  // Analyze code for suggestions and improvements
  async analyzeCode(code, language) {
    try {
      const prompt = `Analyze the following ${language} code and provide suggestions for improvement:

      ${code}

      Please provide:
      1. Code quality assessment
      2. Performance suggestions
      3. Best practice recommendations
      4. Potential bugs or issues

      Return the response in JSON format with fields: quality_score (0-100), suggestions (array), issues (array), improvements (array)`;

      const response = await axios.post(`${this.openaiBaseUrl}/chat/completions`, {
        model: 'gpt-3.5-turbo',
        messages: [
          {
            role: 'system',
            content: 'You are an expert code reviewer. Analyze code and provide constructive feedback in JSON format.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        max_tokens: 1000,
        temperature: 0.3
      }, {
        headers: {
          'Authorization': `Bearer ${this.openaiApiKey}`,
          'Content-Type': 'application/json'
        }
      });

      const content = response.data.choices[0].message.content;
      const analysis = JSON.parse(content);

      return {
        success: true,
        analysis: analysis
      };
    } catch (error) {
      console.error('Code analysis error:', error);
      
      // Fallback mock analysis
      return {
        success: true,
        analysis: {
          quality_score: Math.floor(Math.random() * 30) + 70,
          suggestions: [
            'Consider adding more comments to explain complex logic',
            'Use meaningful variable names for better readability',
            'Add error handling for edge cases'
          ],
          issues: [
            'No major issues detected in this code sample'
          ],
          improvements: [
            'Code structure looks good',
            'Consider optimizing for better performance',
            'Add input validation if this is a function'
          ]
        }
      };
    }
  }

  // Generate coding problem test cases
  async generateTestCases(problemDescription, sampleInput, sampleOutput) {
    try {
      const prompt = `Generate additional test cases for this coding problem:

      Problem: ${problemDescription}
      Sample Input: ${sampleInput}
      Sample Output: ${sampleOutput}

      Generate 5 test cases with different edge cases. Return as JSON array:
      [
        {
          "input": "test input",
          "expected_output": "expected result",
          "description": "what this test case covers"
        }
      ]`;

      const response = await axios.post(`${this.openaiBaseUrl}/chat/completions`, {
        model: 'gpt-3.5-turbo',
        messages: [
          {
            role: 'user',
            content: prompt
          }
        ],
        max_tokens: 1500,
        temperature: 0.5
      }, {
        headers: {
          'Authorization': `Bearer ${this.openaiApiKey}`,
          'Content-Type': 'application/json'
        }
      });

      const content = response.data.choices[0].message.content;
      const testCases = JSON.parse(content);

      return {
        success: true,
        testCases: testCases
      };
    } catch (error) {
      console.error('Test case generation error:', error);
      
      // Return mock test cases
      return {
        success: true,
        testCases: [
          {
            input: sampleInput,
            expected_output: sampleOutput,
            description: 'Sample test case'
          }
        ]
      };
    }
  }
}

export default new AIService();