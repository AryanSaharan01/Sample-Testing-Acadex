import React, { useState, useEffect } from 'react';
import { BookOpen, Trophy, Clock, Bell, TrendingUp, Calendar, Award, AlertCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import apiService from '../../services/api';

const StudentDashboard = () => {
  const { user } = useAuth();
  const [dashboardData, setDashboardData] = useState({
    enrolledSubjects: [],
    upcomingQuizzes: [],
    recentScores: []
  });
  const [stats, setStats] = useState({
    enrolled_subjects: 0,
    quiz_attempts: 0,
    completed_quizzes: 0,
    avg_quiz_score: 0,
    coding_submissions: 0,
    accepted_solutions: 0
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    loadDashboardData();
    loadUserStats();
  }, []);

  const loadDashboardData = async () => {
    try {
      const response = await apiService.users.getDashboardData();
      if (response.success) {
        setDashboardData(response.data);
      }
    } catch (error) {
      console.error('Error loading dashboard data:', error);
      setError('Failed to load dashboard data');
    }
  };

  const loadUserStats = async () => {
    try {
      const response = await apiService.users.getUserStats(user.id);
      if (response.success) {
        setStats(response.stats);
      }
    } catch (error) {
      console.error('Error loading user stats:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const getScoreColor = (score) => {
    if (score >= 80) return 'bg-green-100 dark:bg-green-600 text-green-800 dark:text-white';
    if (score >= 60) return 'bg-yellow-100 dark:bg-yellow-600 text-yellow-800 dark:text-white';
    return 'bg-red-100 dark:bg-red-600 text-red-800 dark:text-white';
  };

  const notifications = [
    { 
      id: 1, 
      message: 'New quiz available in Data Structures', 
      time: '2 hours ago', 
      type: 'quiz',
      urgent: false
    },
    { 
      id: 2, 
      message: 'Assignment deadline approaching for Web Development', 
      time: '1 day ago', 
      type: 'warning',
      urgent: true
    },
    { 
      id: 3, 
      message: 'Great job on your recent performance!', 
      time: '3 days ago', 
      type: 'success',
      urgent: false
    },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Welcome Header */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
              Welcome back, {user?.name}!
            </h1>
            <p className="text-gray-600 dark:text-gray-300 mt-2">
              Here's your academic overview for today
            </p>
          </div>
          <div className="text-right">
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {new Date().toLocaleDateString('en-US', { 
                weekday: 'long', 
                year: 'numeric', 
                month: 'long', 
                day: 'numeric' 
              })}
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

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6">
          <div className="flex items-center">
            <div className="p-2 bg-blue-100 dark:bg-blue-600 rounded-lg">
              <BookOpen className="h-6 w-6 text-blue-600 dark:text-white" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600 dark:text-gray-300">
                Enrolled Subjects
              </p>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">
                {stats.enrolled_subjects || dashboardData.enrolledSubjects.length}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6">
          <div className="flex items-center">
            <div className="p-2 bg-green-100 dark:bg-green-600 rounded-lg">
              <Trophy className="h-6 w-6 text-green-600 dark:text-white" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600 dark:text-gray-300">
                Quizzes Completed
              </p>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">
                {stats.completed_quizzes || dashboardData.recentScores.length}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6">
          <div className="flex items-center">
            <div className="p-2 bg-yellow-100 dark:bg-yellow-600 rounded-lg">
              <TrendingUp className="h-6 w-6 text-yellow-600 dark:text-white" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600 dark:text-gray-300">
                Average Score
              </p>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">
                {Math.round(stats.avg_quiz_score || 0)}%
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6">
          <div className="flex items-center">
            <div className="p-2 bg-purple-100 dark:bg-purple-600 rounded-lg">
              <Award className="h-6 w-6 text-purple-600 dark:text-white" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600 dark:text-gray-300">
                Coding Solutions
              </p>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">
                {stats.accepted_solutions || 0}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Enrolled Subjects */}
        <div className="lg:col-span-2">
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6">
            <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">
              Enrolled Subjects
            </h2>
            <div className="space-y-4">
              {dashboardData.enrolledSubjects.length > 0 ? (
                dashboardData.enrolledSubjects.map(subject => (
                  <div key={subject.id} className="border border-gray-200 dark:border-gray-600 rounded-lg p-4 hover:shadow-md transition-shadow">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center mb-2">
                          <BookOpen className="h-5 w-5 text-blue-600 mr-2" />
                          <h3 className="font-semibold text-gray-900 dark:text-white">
                            {subject.name}
                          </h3>
                        </div>
                        <p className="text-gray-600 dark:text-gray-300 text-sm mb-2">
                          {subject.description}
                        </p>
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                          Instructor: {subject.teacher_name}
                        </p>
                      </div>
                      <div className="text-right">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-600 dark:text-white">
                          {subject.credits || 3} Credits
                        </span>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-8">
                  <BookOpen className="mx-auto h-12 w-12 text-gray-400" />
                  <h3 className="mt-2 text-sm font-medium text-gray-900 dark:text-white">
                    No enrolled subjects
                  </h3>
                  <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                    Browse available subjects to get started with your courses.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Notifications */}
        <div>
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6">
            <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">
              Notifications
            </h2>
            <div className="space-y-3">
              {notifications.map(notification => (
                <div 
                  key={notification.id} 
                  className={`p-3 rounded-lg border-l-4 ${
                    notification.type === 'warning' 
                      ? 'border-yellow-400 bg-yellow-50 dark:bg-yellow-900' 
                      : notification.type === 'success'
                      ? 'border-green-400 bg-green-50 dark:bg-green-900'
                      : 'border-blue-400 bg-blue-50 dark:bg-blue-900'
                  }`}
                >
                  <div className="flex items-start">
                    <div className="flex-shrink-0">
                      {notification.type === 'warning' && (
                        <AlertCircle className="h-5 w-5 text-yellow-600" />
                      )}
                      {notification.type === 'quiz' && (
                        <Clock className="h-5 w-5 text-blue-600" />
                      )}
                      {notification.type === 'success' && (
                        <Trophy className="h-5 w-5 text-green-600" />
                      )}
                    </div>
                    <div className="ml-3 flex-1">
                      <p className="text-sm font-medium text-gray-900 dark:text-white">
                        {notification.message}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                        {notification.time}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Upcoming Quizzes */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">
            Upcoming Quizzes
          </h2>
          <div className="space-y-4">
            {dashboardData.upcomingQuizzes.length > 0 ? (
              dashboardData.upcomingQuizzes.map(quiz => (
                <div key={quiz.id} className="border border-gray-200 dark:border-gray-600 rounded-lg p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <div className="flex items-center mb-2">
                        <Clock className="h-5 w-5 text-blue-600 mr-2" />
                        <h3 className="font-semibold text-gray-900 dark:text-white">
                          {quiz.title}
                        </h3>
                      </div>
                      <p className="text-sm text-gray-600 dark:text-gray-300">
                        {quiz.subject_name}
                      </p>
                      {quiz.start_time && (
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                          Starts: {formatDate(quiz.start_time)}
                        </p>
                      )}
                    </div>
                    <div className="text-right">
                      <div className="text-sm text-gray-600 dark:text-gray-300">
                        {quiz.time_limit} mins
                      </div>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-8">
                <Calendar className="mx-auto h-12 w-12 text-gray-400" />
                <h3 className="mt-2 text-sm font-medium text-gray-900 dark:text-white">
                  No upcoming quizzes
                </h3>
                <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                  Your quiz schedule is clear for now.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Recent Quiz Scores */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">
            Recent Quiz Scores
          </h2>
          <div className="space-y-4">
            {dashboardData.recentScores.length > 0 ? (
              dashboardData.recentScores.map(attempt => (
                <div key={attempt.id} className="border border-gray-200 dark:border-gray-600 rounded-lg p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <h3 className="font-semibold text-gray-900 dark:text-white">
                        {attempt.quiz_title}
                      </h3>
                      <p className="text-sm text-gray-600 dark:text-gray-300">
                        {attempt.subject_name}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                        Completed on {formatDate(attempt.end_time)}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getScoreColor(attempt.percentage)}`}>
                        {Math.round(attempt.percentage)}%
                      </span>
                      <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                        {attempt.time_spent} mins
                      </div>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-8">
                <Trophy className="mx-auto h-12 w-12 text-gray-400" />
                <h3 className="mt-2 text-sm font-medium text-gray-900 dark:text-white">
                  No quiz scores yet
                </h3>
                <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                  Take some quizzes to see your scores here.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default StudentDashboard;