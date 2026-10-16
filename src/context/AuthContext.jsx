import React, { createContext, useContext, useState, useCallback } from 'react';
import * as api from '../services/api.js';

const AuthContext = createContext(null);

const MOCK_USER = { id: 'u_demo', email: 'trader@example.com', displayName: 'Demo Trader', tier: 'free' };

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [authSuccess, setAuthSuccess] = useState(false);
  const clearAuthSuccess = useCallback(() => setAuthSuccess(false), []);

  const doLogin = useCallback(async (email, password) => {
    setLoading(true);
    setError(null);
    try {
      if (api.USE_MOCKS) {
        setUser({ ...MOCK_USER, email });
      } else {
        const { user: u } = await api.login({ email, password });
        setUser(u);
      }
      setAuthSuccess(true);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  const doSignup = useCallback(async (email, password, displayName) => {
    setLoading(true);
    setError(null);
    try {
      if (api.USE_MOCKS) {
        setUser({ ...MOCK_USER, email, displayName });
      } else {
        const { user: u } = await api.signup({ email, password, displayName });
        setUser(u);
      }
      setAuthSuccess(true);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  const doLogout = useCallback(async () => {
    if (!api.USE_MOCKS) await api.logout().catch(() => {});
    setUser(null);
    setAuthSuccess(false);
  }, []);

  return (
    <AuthContext.Provider value={{
      user,
      loading,
      error,
      authSuccess,
      clearAuthSuccess,
      login: doLogin,
      signup: doSignup,
      logout: doLogout,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
