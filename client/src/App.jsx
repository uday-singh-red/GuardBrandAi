import React, { useState, useEffect } from 'react';
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useLocation,
} from 'react-router-dom';

import Navbar from './component/Navbar';
import LoginView from './pages/Authpages/loginView';
import RegisterView from './pages/Authpages/registerView';
import OtpView from './pages/Authpages/otpVerifyView';
import DashboardPage from './component/DashBoard';

import { checkAuthAPI } from './services/AuthServices';
import './App.css';

// Sirf unauthenticated users ke liye (login/register)
function PublicOnlyRoute({ isAuthenticated, children }) {
  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }
  return children;
}

// Sirf authenticated users ke liye (dashboard)
function ProtectedRoute({ isAuthenticated, children }) {
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return children;
}

// OTP route guard: bina pending verification context ke direct access block kare
function OtpRoute({ isAuthenticated, children }) {
  const location = useLocation();

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const hasOtpContext =
    Boolean(location.state?.email) ||
    Boolean(sessionStorage.getItem('pendingVerificationEmail'));

  if (!hasOtpContext) {
    return <Navigate to="/register" replace />;
  }

  return children;
}

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [activeTab, setActiveTab] = useState('creator');

  useEffect(() => {
    const verifyAuth = async () => {
      try {
        const response = await checkAuthAPI();
        setIsAuthenticated(response?.success === true);
      } catch (error) {
        console.error('Authentication check failed:', error);
        setIsAuthenticated(false);
      } finally {
        setIsCheckingAuth(false);
      }
    };

    verifyAuth();
  }, []);

  const handleLoginSuccess = () => {
    sessionStorage.removeItem('pendingVerificationEmail');
    setActiveTab('creator');
    setIsAuthenticated(true);
  };

  const handleLogoutSuccess = () => {
    setIsAuthenticated(false);
    setActiveTab('creator');
  };

  if (isCheckingAuth) {
    return (
      <div className="app-shell">
        <div className="auth-loading">
          Checking authentication...
        </div>
      </div>
    );
  }

  return (
    <BrowserRouter>
      <div className="app-shell">
        {/* Unified Navbar: Logged-in aur Logged-out dono states handle karta hai */}
        <Navbar
          isAuthenticated={isAuthenticated}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          onLogoutSuccess={handleLogoutSuccess}
        />

        <Routes>
          {/* Root Redirect */}
          <Route
            path="/"
            element={
              <Navigate
                to={isAuthenticated ? '/dashboard' : '/login'}
                replace
              />
            }
          />

          {/* Public Auth Routes */}
          <Route
            path="/login"
            element={
              <PublicOnlyRoute isAuthenticated={isAuthenticated}>
                <LoginView onLoginSuccess={handleLoginSuccess} />
              </PublicOnlyRoute>
            }
          />

          <Route
            path="/register"
            element={
              <PublicOnlyRoute isAuthenticated={isAuthenticated}>
                <RegisterView />
              </PublicOnlyRoute>
            }
          />

          <Route
            path="/verify-otp"
            element={
              <OtpRoute isAuthenticated={isAuthenticated}>
                <OtpView onVerifySuccess={handleLoginSuccess} />
              </OtpRoute>
            }
          />

          {/* Protected Dashboard Route */}
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute isAuthenticated={isAuthenticated}>
                <DashboardPage activeTab={activeTab} />
              </ProtectedRoute>
            }
          />

          {/* Catch-all Invalid URL */}
          <Route
            path="*"
            element={
              <Navigate
                to={isAuthenticated ? '/dashboard' : '/login'}
                replace
              />
            }
          />
        </Routes>
      </div>
    </BrowserRouter>
  );
}