import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { 
  BookOpen, 
  Home, 
  FileText, 
  Code, 
  BarChart3, 
  Users, 
  PlusCircle,
  Settings,
  X
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const Sidebar = ({ isOpen, onClose }) => {
  const { user } = useAuth();
  const location = useLocation();

  const isActive = (path) => {
    return location.pathname === path;
  };

  // Navigation items based on user role
  const getNavigationItems = () => {
    if (user?.role === 'teacher') {
      return [
        {
          name: 'Dashboard',
          href: '/teacher-dashboard',
          icon: Home,
        },
        {
          name: 'Manage Subjects',
          href: '/manage-subjects',
          icon: BookOpen,
        },
        {
          name: 'Create Quiz',
          href: '/create-quiz',
          icon: PlusCircle,
        },
        {
          name: 'Class Analytics',
          href: '/class-analytics',
          icon: BarChart3,
        },
        {
          name: 'Students',
          href: '/students',
          icon: Users,
        },
      ];
    } else {
      // Student navigation
      return [
        {
          name: 'Dashboard',
          href: '/dashboard',
          icon: Home,
        },
        {
          name: 'Subjects',
          href: '/subjects',
          icon: BookOpen,
        },
        {
          name: 'Quizzes',
          href: '/quizzes',
          icon: FileText,
        },
        {
          name: 'Coding Section',
          href: '/coding',
          icon: Code,
        },
        {
          name: 'Analytics',
          href: '/analytics',
          icon: BarChart3,
        },
      ];
    }
  };

  const navigationItems = getNavigationItems();

  const sidebarClasses = `
    fixed inset-y-0 left-0 z-30 w-64 bg-white dark:bg-gray-800 shadow-lg transform transition-transform duration-300 ease-in-out
    lg:translate-x-0 lg:static lg:inset-0
    ${isOpen ? 'translate-x-0' : '-translate-x-full'}
  `;

  return (
    <div className={sidebarClasses}>
      {/* Sidebar header */}
      <div className="flex items-center justify-between h-16 px-6 border-b border-gray-200 dark:border-gray-700">
        <Link to="/" className="flex items-center">
          <div className="flex-shrink-0">
            <BookOpen className="h-8 w-8 text-blue-600 dark:text-blue-400" />
          </div>
          <div className="ml-3">
            <h1 className="text-xl font-bold text-gray-900 dark:text-white">
              Acadex
            </h1>
          </div>
        </Link>
        
        {/* Close button for mobile */}
        <button
          onClick={onClose}
          className="p-2 rounded-md text-gray-400 hover:text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700 lg:hidden"
        >
          <X className="h-6 w-6" />
        </button>
      </div>

      {/* User info */}
      <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700">
        <div className="flex items-center">
          {user?.profilePicture ? (
            <img
              className="h-10 w-10 rounded-full"
              src={user.profilePicture}
              alt={user.name}
            />
          ) : (
            <div className="h-10 w-10 rounded-full bg-blue-500 flex items-center justify-center">
              <span className="text-sm font-medium text-white">
                {user?.name?.charAt(0)?.toUpperCase()}
              </span>
            </div>
          )}
          <div className="ml-3">
            <p className="text-sm font-medium text-gray-900 dark:text-white">
              {user?.name}
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400 capitalize">
              {user?.role}
            </p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-4 py-6 space-y-2">
        {navigationItems.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.name}
              to={item.href}
              onClick={onClose}
              className={`
                flex items-center px-4 py-3 text-sm font-medium rounded-lg transition-colors duration-150
                ${
                  isActive(item.href)
                    ? 'bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-200'
                    : 'text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700'
                }
              `}
            >
              <Icon className="h-5 w-5 mr-3" />
              {item.name}
            </Link>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="px-4 py-6 border-t border-gray-200 dark:border-gray-700">
        <Link
          to="/settings"
          onClick={onClose}
          className="flex items-center px-4 py-3 text-sm font-medium text-gray-700 dark:text-gray-200 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors duration-150"
        >
          <Settings className="h-5 w-5 mr-3" />
          Settings
        </Link>
      </div>
    </div>
  );
};

export default Sidebar;