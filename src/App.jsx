import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import Login from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import './App.css';

function RequireAuth({ children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

function Routed() {
  const { user } = useAuth();
  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/app" replace /> : <Login />} />
      <Route
        path="/app/*"
        element={
          <RequireAuth>
            <Dashboard />
          </RequireAuth>
        }
      />
      <Route path="*" element={<Navigate to={user ? '/app' : '/login'} replace />} />
    </Routes>
  );
}

function AuthSuccessOverlay() {
  const { authSuccess, clearAuthSuccess } = useAuth();

  useEffect(() => {
    if (!authSuccess) return undefined;

    const timeoutId = window.setTimeout(clearAuthSuccess, 1800);
    return () => window.clearTimeout(timeoutId);
  }, [authSuccess, clearAuthSuccess]);

  if (!authSuccess) return null;

  return (
    <div className="auth-success" role="status" aria-live="polite">
      <div className="auth-success__content">
        <div className="auth-success__icon">
          <svg viewBox="0 0 48 48" aria-hidden="true">
            <path d="m13 24 7 7 15-15" />
          </svg>
        </div>
        <p className="auth-success__title">Successful</p>
        <p className="auth-success__message">Preparing your dashboard</p>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routed />
        <AuthSuccessOverlay />
      </BrowserRouter>
    </AuthProvider>
  );
}
