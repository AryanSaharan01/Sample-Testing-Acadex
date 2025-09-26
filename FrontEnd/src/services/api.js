// Frontend API Service to connect with backend
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

class ApiService {
  constructor() {
    this.baseURL = API_BASE_URL;
  }

  // Helper method to make API requests
  async request(endpoint, options = {}) {
    const url = `${this.baseURL}${endpoint}`;
    
    const config = {
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
      credentials: 'include', // Include cookies for authentication
      ...options,
    };

    try {
      const response = await fetch(url, config);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || `HTTP error! status: ${response.status}`);
      }

      return data;
    } catch (error) {
      console.error('API request failed:', error);
      throw error;
    }
  }

  // Authentication APIs
  auth = {
    login: async (credentials) => {
      return this.request('/auth/login', {
        method: 'POST',
        body: JSON.stringify(credentials),
      });
    },

    register: async (userData) => {
      return this.request('/auth/register', {
        method: 'POST',
        body: JSON.stringify(userData),
      });
    },

    logout: async () => {
      return this.request('/auth/logout', {
        method: 'POST',
      });
    },

    getCurrentUser: async () => {
      return this.request('/auth/me');
    },

    refreshToken: async () => {
      return this.request('/auth/refresh', {
        method: 'POST',
      });
    },

    changePassword: async (passwordData) => {
      return this.request('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify(passwordData),
      });
    },

    forgotPassword: async (email) => {
      return this.request('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
    },
  };

  // User APIs
  users = {
    getProfile: async (userId) => {
      return this.request(`/users/${userId}`);
    },

    updateProfile: async (userId, userData) => {
      return this.request(`/users/${userId}`, {
        method: 'PUT',
        body: JSON.stringify(userData),
      });
    },

    uploadProfilePicture: async (userId, formData) => {
      return this.request(`/users/${userId}/profile-picture`, {
        method: 'POST',
        headers: {}, // Let browser set Content-Type for FormData
        body: formData,
      });
    },

    getUsers: async (filters = {}) => {
      const queryParams = new URLSearchParams(filters).toString();
      return this.request(`/users${queryParams ? `?${queryParams}` : ''}`);
    },
  };

  // Subject APIs
  subjects = {
    getAll: async (filters = {}) => {
      const queryParams = new URLSearchParams(filters).toString();
      return this.request(`/subjects${queryParams ? `?${queryParams}` : ''}`);
    },

    getById: async (id) => {
      return this.request(`/subjects/${id}`);
    },

    create: async (subjectData) => {
      return this.request('/subjects', {
        method: 'POST',
        body: JSON.stringify(subjectData),
      });
    },

    update: async (id, subjectData) => {
      return this.request(`/subjects/${id}`, {
        method: 'PUT',
        body: JSON.stringify(subjectData),
      });
    },

    delete: async (id) => {
      return this.request(`/subjects/${id}`, {
        method: 'DELETE',
      });
    },

    enroll: async (subjectId) => {
      return this.request(`/subjects/${subjectId}/enroll`, {
        method: 'POST',
      });
    },

    unenroll: async (subjectId) => {
      return this.request(`/subjects/${subjectId}/unenroll`, {
        method: 'DELETE',
      });
    },

    getStudentSubjects: async () => {
      return this.request('/subjects/student/enrolled');
    },

    getEnrolledStudents: async (subjectId) => {
      return this.request(`/subjects/${subjectId}/students`);
    },

    uploadResource: async (subjectId, formData) => {
      return this.request(`/subjects/${subjectId}/resources`, {
        method: 'POST',
        headers: {}, // Let browser set Content-Type for FormData
        body: formData,
      });
    },

    getResources: async (subjectId) => {
      return this.request(`/subjects/${subjectId}/resources`);
    },
  };

  // Quiz APIs
  quizzes = {
    getAll: async (filters = {}) => {
      const queryParams = new URLSearchParams(filters).toString();
      return this.request(`/quizzes${queryParams ? `?${queryParams}` : ''}`);
    },

    getById: async (id) => {
      return this.request(`/quizzes/${id}`);
    },

    create: async (quizData) => {
      return this.request('/quizzes', {
        method: 'POST',
        body: JSON.stringify(quizData),
      });
    },

    update: async (id, quizData) => {
      return this.request(`/quizzes/${id}`, {
        method: 'PUT',
        body: JSON.stringify(quizData),
      });
    },

    delete: async (id) => {
      return this.request(`/quizzes/${id}`, {
        method: 'DELETE',
      });
    },

    getQuestions: async (quizId) => {
      return this.request(`/quizzes/${quizId}/questions`);
    },

    startQuiz: async (quizId) => {
      return this.request(`/quizzes/${quizId}/start`, {
        method: 'POST',
      });
    },

    submitAnswers: async (quizId, answers) => {
      return this.request(`/quizzes/${quizId}/submit`, {
        method: 'POST',
        body: JSON.stringify({ answers }),
      });
    },

    getAttempts: async (quizId, studentId = null) => {
      const endpoint = studentId 
        ? `/quizzes/${quizId}/attempts?student_id=${studentId}`
        : `/quizzes/${quizId}/attempts`;
      return this.request(endpoint);
    },

    getStudentQuizzes: async () => {
      return this.request('/quizzes/student/available');
    },

    generateQuestions: async (topic, difficulty, count) => {
      return this.request('/quizzes/generate-questions', {
        method: 'POST',
        body: JSON.stringify({ topic, difficulty, count }),
      });
    },
  };

  // Coding APIs
  coding = {
    getProblems: async (filters = {}) => {
      const queryParams = new URLSearchParams(filters).toString();
      return this.request(`/coding/problems${queryParams ? `?${queryParams}` : ''}`);
    },

    getProblem: async (id) => {
      return this.request(`/coding/problems/${id}`);
    },

    submitSolution: async (problemId, code, language) => {
      return this.request(`/coding/problems/${problemId}/submit`, {
        method: 'POST',
        body: JSON.stringify({ code, language }),
      });
    },

    runCode: async (code, language, input = '') => {
      return this.request('/coding/run', {
        method: 'POST',
        body: JSON.stringify({ code, language, input }),
      });
    },

    getUserSubmissions: async (problemId = null, filters = {}) => {
      const endpoint = problemId 
        ? `/coding/submissions/${problemId}`
        : '/coding/submissions';
      const queryParams = new URLSearchParams(filters).toString();
      return this.request(`${endpoint}${queryParams ? `?${queryParams}` : ''}`);
    },

    getUserStats: async () => {
      return this.request('/coding/stats');
    },
  };

  // Analytics APIs
  analytics = {
    getStudentAnalytics: async (filters = {}) => {
      const queryParams = new URLSearchParams(filters).toString();
      return this.request(`/analytics/student${queryParams ? `?${queryParams}` : ''}`);
    },

    getTeacherAnalytics: async (filters = {}) => {
      const queryParams = new URLSearchParams(filters).toString();
      return this.request(`/analytics/teacher${queryParams ? `?${queryParams}` : ''}`);
    },

    getSubjectAnalytics: async (subjectId) => {
      return this.request(`/analytics/subjects/${subjectId}`);
    },

    getQuizAnalytics: async (quizId) => {
      return this.request(`/analytics/quizzes/${quizId}`);
    },

    getDashboardData: async (role) => {
      return this.request(`/analytics/dashboard/${role}`);
    },
  };

  // File upload helper
  uploadFile = async (endpoint, file, additionalData = {}) => {
    const formData = new FormData();
    formData.append('file', file);
    
    Object.keys(additionalData).forEach(key => {
      formData.append(key, additionalData[key]);
    });

    return this.request(endpoint, {
      method: 'POST',
      headers: {}, // Let browser set Content-Type for FormData
      body: formData,
    });
  };
}

// Create and export a singleton instance
const apiService = new ApiService();
export default apiService;