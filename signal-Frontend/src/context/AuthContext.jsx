import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import * as api from '../services/api.js';

const AuthContext = createContext(null);
const TOKEN_KEY = 'signalwire_auth_token';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [initializing, setInitializing] = useState(true);
  const [authSuccess, setAuthSuccess] = useState(false);
  const clearAuthSuccess = useCallback(() => setAuthSuccess(false), []);

  useEffect(() => {
    let isMounted = true;
    let token;

    try {
      token = window.localStorage.getItem(TOKEN_KEY);
    } catch (storageError) {
      setError(storageError.message || 'Unable to access saved sign-in data.');
      setInitializing(false);
      return () => {
        isMounted = false;
      };
    }

    if (!token) {
      setInitializing(false);
      return () => {
        isMounted = false;
      };
    }

    api.getCurrentUser(token)
      .then((currentUser) => {
        const authenticatedUser = currentUser?.user ?? currentUser;
        if (!authenticatedUser || typeof authenticatedUser !== 'object') {
          throw new Error('The authentication server returned an invalid user.');
        }
        if (isMounted) setUser(authenticatedUser);
      })
      .catch((requestError) => {
        if (requestError.status === 401 || requestError.status === 403) {
          window.localStorage.removeItem(TOKEN_KEY);
        }
        if (isMounted) setError(requestError.message);
      })
      .finally(() => {
        if (isMounted) setInitializing(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const authenticate = useCallback(async (authRequest) => {
    setLoading(true);
    setError(null);
    try {
      const response = await authRequest();
      if (typeof response?.token !== 'string' || !response.token || !response.user || typeof response.user !== 'object') {
        throw new Error('The authentication server returned an invalid response.');
      }
      window.localStorage.setItem(TOKEN_KEY, response.token);
      setUser(response.user);
      setAuthSuccess(true);
      return true;
    } catch (requestError) {
      setError(requestError.message || 'Unable to sign in. Please try again.');
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  const signUp = useCallback((email, password) =>
    authenticate(() => api.signUp({ email, password })), [authenticate]);

  const signIn = useCallback((email, password) =>
    authenticate(() => api.signIn({ email, password })), [authenticate]);

  const signOut = useCallback(async () => {
    const token = window.localStorage.getItem(TOKEN_KEY);
    setLoading(true);
    setError(null);
    try {
      if (token) await api.logout(token);
    } catch (requestError) {
      setError(requestError.message || 'Unable to sign out from the server.');
    } finally {
      window.localStorage.removeItem(TOKEN_KEY);
      setUser(null);
      setAuthSuccess(false);
      setLoading(false);
    }
  }, []);

  return (
    <AuthContext.Provider value={{
      user,
      loading,
      initializing,
      error,
      authSuccess,
      clearAuthSuccess,
      signUp,
      signIn,
      signOut,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
