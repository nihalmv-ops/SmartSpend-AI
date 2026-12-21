// SmartSpend AI - Authentication Context

import React, { useState, useEffect, useCallback } from 'react';
import { AuthContext } from './useAuth';
import api from '../services/api';
import {
  clearAuthStorage,
  getAuthToken,
  getUser,
  saveAuthToken,
  saveUser,
} from '../utils/storage';

const isTokenValid = (token) => {
  if (!token || typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  try {
    const base64Url = parts[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    const payload = JSON.parse(jsonPayload);
    if (!payload || !payload.sub) return false;
    if (typeof payload.exp === 'number' && payload.exp * 1000 <= Date.now()) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sessionExpired, setSessionExpired] = useState(false);

  const logout = useCallback(() => {
    clearAuthStorage();
    setUser(null);
    setSessionExpired(false);

    if (typeof window !== 'undefined' && window.google?.accounts?.id) {
      try {
        window.google.accounts.id.disableAutoSelect();
      } catch {
        return;
      }
    }
  }, []);

  useEffect(() => {
    const restoreSession = () => {
      const storedToken = getAuthToken();
      const storedUser = getUser();

      if (storedToken && storedUser && isTokenValid(storedToken)) {
        setUser(storedUser);
        setSessionExpired(false);
      } else {
        if (storedToken || storedUser) {
          clearAuthStorage();
          if (storedToken && !isTokenValid(storedToken)) {
            setSessionExpired(true);
          }
        }
        setUser(null);
      }
      setLoading(false);
    };

    restoreSession();

    const handleUnauthorized = () => {
      clearAuthStorage();
      setUser(null);
      setSessionExpired(true);
    };

    window.addEventListener('smartspend:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('smartspend:unauthorized', handleUnauthorized);
  }, []);

  const loginWithGoogle = useCallback(async (idToken) => {
    if (!idToken || typeof idToken !== 'string') {
      throw new Error('Google sign-in did not return a valid credential.');
    }

    const response = await api.post('/auth/google', { idToken });
    const data = response.data;

    if (!data?.success || !data?.token || !data?.user) {
      throw new Error(data?.message || 'Unexpected response from authentication server.');
    }

    if (!isTokenValid(data.token)) {
      throw new Error('Received an invalid authentication token from server.');
    }

    saveAuthToken(data.token);
    saveUser(data.user);
    setUser(data.user);
    setSessionExpired(false);

    return data.user;
  }, []);

  const value = {
    user,
    loading,
    isAuthenticated: Boolean(user),
    sessionExpired,
    clearSessionExpired: () => setSessionExpired(false),
    loginWithGoogle,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
