import React, { createContext, useContext, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import apiService from '../services/api.js';

const AuthContext = createContext();

// Development mode flag - set to true to bypass authentication
const DEV_MODE = true;

// Mock user data for development
const MOCK_USER = {
  id: '1',
  username: 'testuser',
  email: 'test@example.com',
  name: 'Test User',
  role: 'admin', // or 'student' or 'teacher'
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    // Skip authentication check in dev mode
    if (DEV_MODE) {
      setUser(MOCK_USER);
      setLoading(false);
      return;
    }
    checkAuth();
  }, []);

  const checkAuth = async () => {
    try {
      const response = await apiService.auth.getCurrentUser();
      if (response.success && response.user) {
        setUser(response.user);
      }
    } catch (error) {
      setError(error.message);
    } finally {
      setLoading(false);
    }
  };

  const login = async (credentials) => {
    if (DEV_MODE) {
      setUser(MOCK_USER);
      navigate('/dashboard');
      return { success: true, user: MOCK_USER };
    }

    try {
      const response = await apiService.auth.login(credentials);
      if (response.success && response.user) {
        setUser(response.user);
        navigate('/dashboard');
        return { success: true, user: response.user };
      }
      throw new Error(response.message || 'Login failed');
    } catch (error) {
      setError(error.message);
      return { success: false, error: error.message };
    }
  };

  const logout = async () => {
    if (DEV_MODE) {
      setUser(null);
      navigate('/login');
      return;
    }

    try {
      await apiService.auth.logout();
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      setUser(null);
      navigate('/login');
    }
  };

  const value = {
    user,
    loading,
    error,
    login,
    logout,
    isAuthenticated: !!user,
    isAdmin: () => user?.role === 'admin',
    isTeacher: () => user?.role === 'teacher',
    isStudent: () => user?.role === 'student',
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};

export const withAuth = (WrappedComponent) => {
  return (props) => {
    const auth = useAuth();
    return <WrappedComponent {...props} auth={auth} />;
  };
};

export const withRole = (allowedRoles) => (WrappedComponent) => {
  return (props) => {
    const { user, isAuthenticated } = useAuth();
    
    if (!isAuthenticated || !allowedRoles.includes(user?.role)) {
      return (
        <div className="flex items-center justify-center min-h-screen">
          <div className="text-center">
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
              Access Denied
            </h2>
            <p className="text-gray-600 dark:text-gray-300">
              You don't have permission to access this page.
            </p>
          </div>
        </div>
      );
    }
    
    return <WrappedComponent {...props} />;
  };
};

export default AuthContext;