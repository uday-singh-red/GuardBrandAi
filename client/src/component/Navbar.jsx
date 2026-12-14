import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  FaUserEdit,
  FaUserShield,
  FaFileUpload,
  FaSignOutAlt,
} from 'react-icons/fa';
import { logoutAPI } from '../services/AuthServices';
import './Navbar.css';

export default function Navbar({
  isAuthenticated,
  activeTab,
  setActiveTab,
  onLogoutSuccess,
}) {
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleTabClick = (tab) => {
    if (typeof setActiveTab === 'function') {
      setActiveTab(tab);
    }
    navigate('/dashboard');
  };

  const handleLogout = async () => {
    try {
      setLoading(true);
      await logoutAPI();
      if (typeof onLogoutSuccess === 'function') {
        onLogoutSuccess();
      }
      navigate('/login', { replace: true });
    } catch (error) {
      console.error('Logout failed:', error);
    } finally {
      setLoading(false);
    }
  };

  // Logged-in Navigation
  if (isAuthenticated) {
    return (
      <nav className="app-navbar" aria-label="Main navigation">
        <div className="app-navbar-brand">
          <span className="brand-title">Inkloom AI</span>
          <span className="brand-subtitle">Brand Governance Platform</span>
        </div>

        <div className="app-navbar-actions">
          <button
            type="button"
            className={`nav-pill-btn ${activeTab === 'creator' ? 'selected' : ''}`}
            onClick={() => handleTabClick('creator')}
          >
            <FaUserEdit />
            <span>Creator Studio</span>
          </button>

          <button
            type="button"
            className={`nav-pill-btn ${activeTab === 'admin' ? 'selected' : ''}`}
            onClick={() => handleTabClick('admin')}
          >
            <FaUserShield />
            <span>Admin Dashboard</span>
          </button>

          <button
            type="button"
            className={`nav-pill-btn ${activeTab === 'guidelines' ? 'selected' : ''}`}
            onClick={() => handleTabClick('guidelines')}
          >
            <FaFileUpload />
            <span>RAG Knowledge Base</span>
          </button>

          <button
            type="button"
            className="nav-pill-btn logout-pill-btn"
            onClick={handleLogout}
            disabled={loading}
          >
            <FaSignOutAlt />
            <span>{loading ? 'Logging out...' : 'Logout'}</span>
          </button>
        </div>
      </nav>
    );
  }

  // Logged-out Navigation
  return (
    <nav className="app-navbar" aria-label="Authentication navigation">
      <div className="app-navbar-brand">
        <span className="brand-title">Inkloom AI</span>
        <span className="brand-subtitle">Welcome</span>
      </div>

      <div className="app-navbar-actions">
        <NavLink
          to="/login"
          className={({ isActive }) =>
            `nav-pill-btn ${isActive ? 'selected' : ''}`
          }
        >
          Login
        </NavLink>

        <NavLink
          to="/register"
          className={({ isActive }) =>
            `nav-pill-btn ${isActive ? 'selected' : ''}`
          }
        >
          Register
        </NavLink>
      </div>
    </nav>
  );
}