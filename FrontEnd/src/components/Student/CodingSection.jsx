import React, { useState, useEffect } from 'react';
import { Editor } from '@monaco-editor/react';
import { Play, RotateCcw, BookOpen, CheckCircle, XCircle, Code, Trophy, Clock, AlertCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import apiService from '../../services/api';

const StudentCodingSection = () => {
  const { user } = useAuth();
  const [problems, setProblems] = useState([]);
  const [selectedProblem, setSelectedProblem] = useState(null);
  const [code, setCode] = useState('');
  const [language, setLanguage] = useState('javascript');
  const [output, setOutput] = useState('');
  const [isRunning, setIsRunning] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissions, setSubmissions] = useState([]);
  const [testResults, setTestResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState({
    difficulty: '',
    search: ''
  });

  useEffect(() => {
    loadProblems();
  }, [filters]);

  useEffect(() => {
    if (selectedProblem) {
      loadProblemDetails(selectedProblem.id);
      setCode(selectedProblem.starter_code?.[language] || '// Write your solution here\n');
    }
  }, [selectedProblem, language]);

  const loadProblems = async () => {
    try {
      setLoading(true);
      const response = await apiService.coding.getProblems(filters);
      if (response.success) {
        setProblems(response.problems);
        if (response.problems.length > 0 && !selectedProblem) {
          setSelectedProblem(response.problems[0]);
        }
      }
    } catch (error) {
      console.error('Error loading problems:', error);
      setError('Failed to load coding problems');
    } finally {
      setLoading(false);
    }
  };

  const loadProblemDetails = async (problemId) => {
    try {
      const response = await apiService.coding.getProblem(problemId);
      if (response.success) {
        setSelectedProblem(response.problem);
        if (response.problem.userSubmissions) {
          setSubmissions(response.problem.userSubmissions);
        }
      }
    } catch (error) {
      console.error('Error loading problem details:', error);
    }
  };

  const handleProblemSelect = (problem) => {
    setSelectedProblem(problem);
    setOutput('');
    setTestResults([]);
  };

  const runCode = async () => {
    setIsRunning(true);
    setOutput('Running code...\n');
    setTestResults([]);
    
    try {
      const response = await apiService.coding.runCode(code, language, '');
      
      if (response.success) {
        const result = response.result;
        if (result.success) {
          setOutput(`Output:\n${result.output}\n\nExecution Time: ${result.executionTime}ms\nMemory Used: ${result.memoryUsed}KB`);
        } else {
          setOutput(`Error:\n${result.error}\n\nStatus: ${result.status}`);
        }
      } else {
        setOutput('Failed to execute code. Please try again.');
      }
    } catch (error) {
      console.error('Code execution error:', error);
      setOutput('Error: Failed to execute code');
    } finally {
      setIsRunning(false);
    }
  };

  const submitSolution = async () => {
    if (!selectedProblem) return;
    
    setIsSubmitting(true);
    setOutput('Submitting solution...\n');
    setTestResults([]);
    
    try {
      const response = await apiService.coding.submitSolution(selectedProblem.id, code, language);
      
      if (response.success) {
        const submission = response.submission;
        setOutput(`Submission Result:\nStatus: ${submission.status}\nTest Cases Passed: ${submission.test_cases_passed}/${submission.total_test_cases}\nExecution Time: ${submission.execution_time}ms\nMemory Used: ${submission.memory_used}KB`);
        
        // Mock test results for display
        if (submission.test_cases_passed > 0) {
          const mockResults = Array.from({ length: submission.total_test_cases }, (_, index) => ({
            passed: index < submission.test_cases_passed,
            input: `Test case ${index + 1}`,
            expected: 'Expected output',
            actual: index < submission.test_cases_passed ? 'Correct output' : 'Wrong output'
          }));
          setTestResults(mockResults);
        }
        
        // Reload submissions
        loadProblemDetails(selectedProblem.id);
      } else {
        setOutput('Failed to submit solution. Please try again.');
      }
    } catch (error) {
      console.error('Submission error:', error);
      setOutput('Error: Failed to submit solution');
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetCode = () => {
    if (selectedProblem && selectedProblem.starter_code && selectedProblem.starter_code[language]) {
      setCode(selectedProblem.starter_code[language]);
    } else {
      setCode('// Write your solution here\n');
    }
    setOutput('');
    setTestResults([]);
  };

  const getDifficultyColor = (difficulty) => {
    switch (difficulty?.toLowerCase()) {
      case 'easy': return 'bg-green-100 text-green-800 dark:bg-green-600 dark:text-white';
      case 'medium': return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-600 dark:text-white';
      case 'hard': return 'bg-red-100 text-red-800 dark:bg-red-600 dark:text-white';
      default: return 'bg-gray-100 text-gray-800 dark:bg-gray-600 dark:text-white';
    }
  };

  const getStatusColor = (status) => {
    switch (status?.toLowerCase()) {
      case 'accepted': return 'text-green-600 dark:text-green-400';
      case 'wrong_answer': return 'text-red-600 dark:text-red-400';
      case 'time_limit_exceeded': return 'text-yellow-600 dark:text-yellow-400';
      case 'runtime_error': return 'text-orange-600 dark:text-orange-400';
      default: return 'text-gray-600 dark:text-gray-400';
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white flex items-center">
              <Code className="mr-3 h-8 w-8 text-blue-600" />
              Coding Section
            </h1>
            <p className="text-gray-600 dark:text-gray-300 mt-2">
              Practice coding problems and improve your programming skills
            </p>
          </div>
        </div>
      </div>

      {/* Error Message */}
      {error && (
        <div className="bg-red-50 dark:bg-red-900 border border-red-200 dark:border-red-700 text-red-700 dark:text-red-200 px-4 py-3 rounded-md flex items-center">
          <AlertCircle className="h-5 w-5 mr-2" />
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Problem List */}
        <div className="lg:col-span-4">
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md">
            {/* Filters */}
            <div className="p-4 border-b border-gray-200 dark:border-gray-600">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                Problems
              </h2>
              <div className="space-y-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Search
                  </label>
                  <input
                    type="text"
                    value={filters.search}
                    onChange={(e) => setFilters(prev => ({ ...prev, search: e.target.value }))}
                    placeholder="Search problems..."
                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-700 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Difficulty
                  </label>
                  <select
                    value={filters.difficulty}
                    onChange={(e) => setFilters(prev => ({ ...prev, difficulty: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-700 dark:text-white"
                  >
                    <option value="">All Difficulties</option>
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Problem List */}
            <div className="max-h-96 overflow-y-auto">
              {problems.map(problem => (
                <div
                  key={problem.id}
                  onClick={() => handleProblemSelect(problem)}
                  className={`p-4 border-b border-gray-200 dark:border-gray-600 cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors ${
                    selectedProblem?.id === problem.id ? 'bg-blue-50 dark:bg-blue-900' : ''
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="font-medium text-gray-900 dark:text-white">
                      {problem.title}
                    </h3>
                    <span className={`px-2 py-1 text-xs rounded-full ${getDifficultyColor(problem.difficulty)}`}>
                      {problem.difficulty}
                    </span>
                  </div>
                  <p className="text-sm text-gray-600 dark:text-gray-300 line-clamp-2">
                    {problem.description?.substring(0, 100)}...
                  </p>
                  {problem.acceptance_rate && (
                    <div className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                      Acceptance: {problem.acceptance_rate}%
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Problem Details and Editor */}
        <div className="lg:col-span-8 space-y-6">
          {selectedProblem && (
            <>
              {/* Problem Description */}
              <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md">
                <div className="p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
                      {selectedProblem.title}
                    </h2>
                    <span className={`px-3 py-1 rounded-full text-sm ${getDifficultyColor(selectedProblem.difficulty)}`}>
                      {selectedProblem.difficulty}
                    </span>
                  </div>

                  <div className="prose dark:prose-invert max-w-none">
                    <h3>Description</h3>
                    <p className="text-gray-700 dark:text-gray-300">
                      {selectedProblem.description}
                    </p>

                    {selectedProblem.input_format && (
                      <>
                        <h3>Input Format</h3>
                        <pre className="bg-gray-100 dark:bg-gray-700 p-3 rounded text-sm">
                          {selectedProblem.input_format}
                        </pre>
                      </>
                    )}

                    {selectedProblem.output_format && (
                      <>
                        <h3>Output Format</h3>
                        <pre className="bg-gray-100 dark:bg-gray-700 p-3 rounded text-sm">
                          {selectedProblem.output_format}
                        </pre>
                      </>
                    )}

                    {selectedProblem.constraints && (
                      <>
                        <h3>Constraints</h3>
                        <pre className="bg-gray-100 dark:bg-gray-700 p-3 rounded text-sm">
                          {selectedProblem.constraints}
                        </pre>
                      </>
                    )}

                    {selectedProblem.examples && selectedProblem.examples.length > 0 && (
                      <>
                        <h3>Examples</h3>
                        {selectedProblem.examples.map((example, index) => (
                          <div key={index} className="mb-4">
                            <h4 className="font-medium">Example {index + 1}:</h4>
                            <div className="grid grid-cols-2 gap-4">
                              <div>
                                <p className="text-sm font-medium text-gray-600 dark:text-gray-400">Input:</p>
                                <pre className="bg-gray-100 dark:bg-gray-700 p-2 rounded text-sm">
                                  {example.input}
                                </pre>
                              </div>
                              <div>
                                <p className="text-sm font-medium text-gray-600 dark:text-gray-400">Output:</p>
                                <pre className="bg-gray-100 dark:bg-gray-700 p-2 rounded text-sm">
                                  {example.expected_output}
                                </pre>
                              </div>
                            </div>
                            {example.explanation && (
                              <p className="text-sm text-gray-600 dark:text-gray-400 mt-2">
                                <strong>Explanation:</strong> {example.explanation}
                              </p>
                            )}
                          </div>
                        ))}
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Code Editor */}
              <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md">
                {/* Editor Header */}
                <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-600">
                  <div className="flex items-center space-x-4">
                    <h3 className="text-lg font-medium text-gray-900 dark:text-white">
                      Code Editor
                    </h3>
                    <select
                      value={language}
                      onChange={(e) => setLanguage(e.target.value)}
                      className="px-3 py-1 border border-gray-300 dark:border-gray-600 rounded text-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-700 dark:text-white"
                    >
                      <option value="javascript">JavaScript</option>
                      <option value="python">Python</option>
                      <option value="java">Java</option>
                      <option value="cpp">C++</option>
                      <option value="c">C</option>
                    </select>
                  </div>
                  <div className="flex space-x-2">
                    <button
                      onClick={resetCode}
                      className="px-3 py-2 text-sm text-gray-600 dark:text-gray-300 border border-gray-300 dark:border-gray-600 rounded hover:bg-gray-50 dark:hover:bg-gray-700"
                    >
                      <RotateCcw className="h-4 w-4 mr-1 inline" />
                      Reset
                    </button>
                    <button
                      onClick={runCode}
                      disabled={isRunning}
                      className="px-3 py-2 text-sm text-white bg-green-600 hover:bg-green-700 rounded disabled:opacity-50"
                    >
                      <Play className="h-4 w-4 mr-1 inline" />
                      {isRunning ? 'Running...' : 'Run'}
                    </button>
                    <button
                      onClick={submitSolution}
                      disabled={isSubmitting}
                      className="px-3 py-2 text-sm text-white bg-blue-600 hover:bg-blue-700 rounded disabled:opacity-50"
                    >
                      <Trophy className="h-4 w-4 mr-1 inline" />
                      {isSubmitting ? 'Submitting...' : 'Submit'}
                    </button>
                  </div>
                </div>

                {/* Editor */}
                <div className="h-96">
                  <Editor
                    language={language}
                    value={code}
                    onChange={(value) => setCode(value || '')}
                    theme="vs-light"
                    options={{
                      minimap: { enabled: false },
                      fontSize: 14,
                      lineNumbers: 'on',
                      scrollBeyondLastLine: false,
                      automaticLayout: true,
                      wordWrap: 'on'
                    }}
                  />
                </div>

                {/* Output and Test Results */}
                <div className="p-4 border-t border-gray-200 dark:border-gray-600">
                  {output && (
                    <div className="mb-4">
                      <h4 className="text-md font-medium text-gray-900 dark:text-white mb-2">Output</h4>
                      <pre className="bg-gray-100 dark:bg-gray-700 p-3 rounded text-sm overflow-x-auto">
                        {output}
                      </pre>
                    </div>
                  )}

                  {testResults.length > 0 && (
                    <div>
                      <h4 className="text-md font-medium text-gray-900 dark:text-white mb-3">Test Results</h4>
                      <div className="space-y-2">
                        {testResults.map((result, index) => (
                          <div key={index} className="flex items-center justify-between p-3 border border-gray-200 dark:border-gray-600 rounded">
                            <div className="flex items-center">
                              {result.passed ? (
                                <CheckCircle className="h-5 w-5 text-green-600 mr-2" />
                              ) : (
                                <XCircle className="h-5 w-5 text-red-600 mr-2" />
                              )}
                              <span className="text-sm font-medium text-gray-900 dark:text-white">
                                Test {index + 1}
                              </span>
                            </div>
                            <span className={`text-sm font-medium ${result.passed ? 'text-green-600' : 'text-red-600'}`}>
                              {result.passed ? 'Passed' : 'Failed'}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Previous Submissions */}
                  {submissions.length > 0 && (
                    <div className="mt-6">
                      <h4 className="text-md font-medium text-gray-900 dark:text-white mb-3">Previous Submissions</h4>
                      <div className="space-y-2">
                        {submissions.slice(0, 3).map((submission, index) => (
                          <div key={index} className="flex items-center justify-between p-3 border border-gray-200 dark:border-gray-600 rounded">
                            <div>
                              <span className="text-sm font-medium text-gray-900 dark:text-white">
                                {submission.language}
                              </span>
                              <span className="text-xs text-gray-500 dark:text-gray-400 ml-2">
                                {new Date(submission.submitted_at).toLocaleDateString()}
                              </span>
                            </div>
                            <span className={`text-sm font-medium ${getStatusColor(submission.status)}`}>
                              {submission.status.replace('_', ' ').toUpperCase()}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default StudentCodingSection;