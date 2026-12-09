import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, getStoredToken, setStoredToken } from '../services/api';
import type { User } from '../types';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  demoMode: boolean;
  unreadNotifications: number;
  login: (email: string, password: string) => Promise<User>;
  register: (name: string, email: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  refreshUnreadNotifications: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [demoMode, setDemoMode] = useState(true);
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  const refreshUnreadNotifications = useCallback(async () => {
    if (!getStoredToken()) {
      setUnreadNotifications(0);
      return;
    }
    try {
      const items = await api.notifications.list();
      setUnreadNotifications(items.filter((n) => !n.is_read).length);
    } catch {
      // ignore if unauthenticated
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    async function bootstrap() {
      try {
        const health = await api.health();
        if (mounted) setDemoMode(health.demo_mode);
      } catch {
        // default to true
      }

      const token = getStoredToken();
      if (!token) {
        if (mounted) setLoading(false);
        return;
      }

      try {
        const me = await api.auth.me();
        if (mounted) {
          setUser(me);
        }
        const notifs = await api.notifications.list();
        if (mounted) {
          setUnreadNotifications(notifs.filter((n) => !n.is_read).length);
        }
      } catch {
        setStoredToken(null);
        if (mounted) setUser(null);
      } finally {
        if (mounted) setLoading(false);
      }
    }
    bootstrap();
    return () => {
      mounted = false;
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const res = await api.auth.login(email, password);
    setStoredToken(res.access_token);
    setUser(res.user);
    setDemoMode(res.demo_mode);
    try {
      const notifs = await api.notifications.list();
      setUnreadNotifications(notifs.filter((n) => !n.is_read).length);
    } catch {
      setUnreadNotifications(0);
    }
    return res.user;
  }, []);

  const register = useCallback(async (name: string, email: string, password: string) => {
    const res = await api.auth.register(name, email, password);
    setStoredToken(res.access_token);
    setUser(res.user);
    setDemoMode(res.demo_mode);
    setUnreadNotifications(1);
    return res.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.auth.logout();
    } catch {
      // stateless fallback
    }
    setStoredToken(null);
    setUser(null);
    setUnreadNotifications(0);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        demoMode,
        unreadNotifications,
        login,
        register,
        logout,
        refreshUnreadNotifications,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
