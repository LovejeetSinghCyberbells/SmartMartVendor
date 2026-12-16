import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { setAccessToken } from '../../../shared/api/apiClient';
import { vendorRealtimeSocket } from '../../../shared/services/realtimeSocket';
import { devicesApi } from '../../account/services/devicesApi';
import { authApi, type SessionUser } from '../services/authApi';

interface AuthContextValue {
  user: SessionUser | null;
  isAuthenticated: boolean;
  isRestoring: boolean;
  login: (identifier: string, password: string) => Promise<SessionUser>;
  registerCustomer: (input: {
    registrationToken: string;
    name: string;
    password: string;
    email?: string;
  }) => Promise<SessionUser>;
  logout: () => Promise<void>;
  restore: () => Promise<SessionUser | null>;
  refreshProfile: () => Promise<SessionUser | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [isRestoring, setIsRestoring] = useState(false);

  const login = useCallback(async (identifier: string, password: string) => {
    const res = await authApi.login(identifier, password);
    setUser(res.user);
    vendorRealtimeSocket.connect(res.accessToken);
    devicesApi.syncStoredDeviceIfPresent().catch(() => {});
    return res.user;
  }, []);

  const registerCustomer = useCallback(
    async (input: {
      registrationToken: string;
      name: string;
      password: string;
      email?: string;
    }) => {
      const res = await authApi.registerCustomer(input);
      setUser(res.user);
      vendorRealtimeSocket.connect(res.accessToken);
      return res.user;
    },
    [],
  );

  const logout = useCallback(async () => {
    try {
      vendorRealtimeSocket.disconnect();
      await devicesApi.unregisterDevice().catch(() => {});
      await authApi.logout();
    } catch {
      setAccessToken(null);
    } finally {
      vendorRealtimeSocket.disconnect();
      setUser(null);
    }
  }, []);

  const restore = useCallback(async () => {
    setIsRestoring(true);
    try {
      const token = await authApi.refresh();
      if (!token) {
        vendorRealtimeSocket.disconnect();
        setUser(null);
        return null;
      }
      const me = await authApi.me();
      setUser(me);
      vendorRealtimeSocket.connect(token);
      devicesApi.syncStoredDeviceIfPresent().catch(() => {});
      return me;
    } catch {
      vendorRealtimeSocket.disconnect();
      setAccessToken(null);
      setUser(null);
      return null;
    } finally {
      setIsRestoring(false);
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    try {
      const me = await authApi.me();
      setUser(me);
      devicesApi.syncStoredDeviceIfPresent().catch(() => {});
      return me;
    } catch {
      return null;
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isRestoring,
      login,
      registerCustomer,
      logout,
      restore,
      refreshProfile,
    }),
    [user, isRestoring, login, registerCustomer, logout, restore, refreshProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside <AuthProvider>');
  }
  return ctx;
}

export function useOptionalAuth(): AuthContextValue | null {
  return useContext(AuthContext);
}
