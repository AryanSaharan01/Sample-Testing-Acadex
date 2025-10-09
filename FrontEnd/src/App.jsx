import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';

// Import Components
import Login from './components/Auth/Login';
import DashboardLayout from './components/Layout/DashboardLayout';
import ProtectedRoute from './components/ProtectedRoute';

// Student Components
import StudentDashboard from './components/Student/Dashboard';
import StudentSubjects from './components/Student/Subjects';
import StudentQuizzes from './components/Student/Quizzes';
import StudentCodingSection from './components/Student/CodingSection';
import StudentAnalytics from './components/Student/Analytics';

// Teacher Components
import TeacherDashboard from './components/Teacher/Dashboard';
import TeacherSubjectManagement from './components/Teacher/SubjectManagement';
import TeacherCreateQuiz from './components/Teacher/CreateQuiz';
import TeacherClassAnalytics from './components/Teacher/ClassAnalytics';

// Common Components
import Profile from './components/Profile';
import NotFound from './components/NotFound';
import LoadingSpinner from './components/Common/LoadingSpinner';
import ErrorBoundary from './components/Common/ErrorBoundary';

// Landing Page Component
import LandingPage from './components/LandingPage';

// Loading component for auth state
const AuthLoader = ({ children }) => {
  const { isLoading } = useAuth();

  if (isLoading) {
    return <LoadingSpinner />;
  }

  return children;
};

// Main App routing component
const AppRoutes = () => {
  const { isAuthenticated, user } = useAuth();

  return (
    <Routes>
      {/* Public routes */}
      <Route 
        path="/login" 
        element={!isAuthenticated ? <Login /> : <Navigate to="/dashboard" replace />} 
      />
      
      {/* Protected routes */}
      <Route path="/" element={<ProtectedRoute><DashboardLayout /></ProtectedRoute>}>
        {/* Dashboard redirect based on role */}
        <Route 
          index 
          element={
            <Navigate 
              to={user?.role === 'teacher' ? '/teacher-dashboard' : '/dashboard'} 
              replace 
            />
          } 
        />
        
        {/* Student routes */}
        <Route path="dashboard" element={
          <ProtectedRoute requiredRole="student">
            <StudentDashboard />
          </ProtectedRoute>
        } />
        
        <Route path="subjects" element={
          <ProtectedRoute requiredRole="student">
            <StudentSubjects />
          </ProtectedRoute>
        } />
        
        <Route path="quizzes" element={
          <ProtectedRoute requiredRole="student">
            <StudentQuizzes />
          </ProtectedRoute>
        } />
        
        <Route path="coding" element={
          <ProtectedRoute requiredRole="student">
            <StudentCodingSection />
          </ProtectedRoute>
        } />
        
        <Route path="analytics" element={
          <ProtectedRoute requiredRole="student">
            <StudentAnalytics />
          </ProtectedRoute>
        } />

        {/* Teacher routes */}
        <Route path="teacher-dashboard" element={
          <ProtectedRoute requiredRole="teacher">
            <TeacherDashboard />
          </ProtectedRoute>
        } />
        
        <Route path="manage-subjects" element={
          <ProtectedRoute requiredRole="teacher">
            <TeacherSubjectManagement />
          </ProtectedRoute>
        } />
        
        <Route path="create-quiz" element={
          <ProtectedRoute requiredRole="teacher">
            <TeacherCreateQuiz />
          </ProtectedRoute>
        } />
        
        <Route path="class-analytics" element={
          <ProtectedRoute requiredRole="teacher">
            <TeacherClassAnalytics />
          </ProtectedRoute>
        } />

        {/* Common routes */}
        <Route path="profile" element={<Profile />} />
      </Route>

      {/* Catch all route */}
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
};

// Main App component
function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <Router>
          <AuthProvider>
            <AppRoutes />
          </AuthProvider>
        </Router>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;