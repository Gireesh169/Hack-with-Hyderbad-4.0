import { createContext, useContext, useEffect, useState } from 'react';
import {
  authApi,
  clearAuthSession,
  demoApi,
  getStoredToken,
  getStoredUser,
  setAuthSession,
} from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => getStoredUser());
  const [token, setToken] = useState(() => getStoredToken());
  const [initializing, setInitializing] = useState(true);

  useEffect(() => {
    const handleUnauthorized = () => {
      setToken(null);
      setUser(null);
    };
    window.addEventListener('dealmind:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('dealmind:unauthorized', handleUnauthorized);
  }, []);

  useEffect(() => {
    let active = true;
    async function verifySession() {
      if (!token) {
        setInitializing(false);
        return;
      }
      try {
        const profile = await authApi.me();
        if (active) {
          setUser(profile);
          setAuthSession(token, profile);
        }
      } catch {
        if (active) {
          clearAuthSession();
          setToken(null);
          setUser(null);
        }
      } finally {
        if (active) setInitializing(false);
      }
    }
    verifySession();
    return () => {
      active = false;
    };
  }, [token]);

  const login = async (email, password) => {
    const data = await authApi.login({ email, password });
    setAuthSession(data.token, data.user);
    setToken(data.token);
    setUser(data.user);
    return data.user;
  };

  const register = async (payload) => {
    const data = await authApi.register(payload);
    setAuthSession(data.token, data.user);
    setToken(data.token);
    setUser(data.user);
    return data.user;
  };

  const loginDemoWorkspace = async () => {
    const data = await demoApi.bootstrap();
    const auth = data.auth;
    setAuthSession(auth.token, auth.user);
    setToken(auth.token);
    setUser(auth.user);
    return data;
  };

  const logout = () => {
    clearAuthSession();
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        initializing,
        isAuthenticated: Boolean(token && user),
        login,
        register,
        loginDemoWorkspace,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
