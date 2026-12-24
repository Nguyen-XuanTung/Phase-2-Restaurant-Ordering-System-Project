import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { login as loginApi } from '../api/auth';
import { setTokenProvider, setUnauthorizedHandler } from '../api/client';
import type { UserAccount } from '../api/types';

const STORAGE_KEY = 'byteme_auth_v1';

interface StoredAuth {
  accessToken: string;
  user: UserAccount;
  expiresAt: number;
}

function loadStoredAuth(): StoredAuth | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredAuth>;
    if (
      !parsed ||
      typeof parsed.accessToken !== 'string' ||
      !parsed.user ||
      typeof parsed.expiresAt !== 'number'
    ) {
      window.localStorage.removeItem(STORAGE_KEY);
      return null;
    }
    // Hết hạn (chừa biên 5 giây)
    if (parsed.expiresAt <= Date.now() + 5000) {
      window.localStorage.removeItem(STORAGE_KEY);
      return null;
    }
    return parsed as StoredAuth;
  } catch {
    window.localStorage.removeItem(STORAGE_KEY);
    return null;
  }
}

interface AuthContextValue {
  user: UserAccount | null;
  token: string | null;
  isAuthenticated: boolean;
  sessionMessage: string | null;
  clearSessionMessage: () => void;
  login: (email: string, password: string) => Promise<UserAccount>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<StoredAuth | null>(() => loadStoredAuth());
  const [sessionMessage, setSessionMessage] = useState<string | null>(null);

  const tokenRef = useRef<string | null>(auth?.accessToken ?? null);
  tokenRef.current = auth?.accessToken ?? null;

  const clearAuth = useCallback((message?: string) => {
    tokenRef.current = null;
    setAuth(null);
    window.localStorage.removeItem(STORAGE_KEY);
    if (message) {
      setSessionMessage(message);
    }
  }, []);

  // Đăng ký token provider & 401 handler đồng bộ cho API client
  setTokenProvider(() => tokenRef.current);

  useEffect(() => {
    setTokenProvider(() => tokenRef.current);
    setUnauthorizedHandler(() => {
      clearAuth('Phiên đăng nhập đã hết hạn hoặc không hợp lệ. Vui lòng đăng nhập lại.');
    });
  }, [clearAuth]);

  const login = useCallback(async (email: string, password: string): Promise<UserAccount> => {
    const res = await loginApi({ email, password });
    const nextAuth: StoredAuth = {
      accessToken: res.accessToken,
      user: res.user,
      expiresAt: Date.now() + res.expiresIn * 1000,
    };
    tokenRef.current = res.accessToken;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextAuth));
    setSessionMessage(null);
    setAuth(nextAuth);
    return res.user;
  }, []);

  const logout = useCallback(() => {
    clearAuth();
    setSessionMessage(null);
  }, [clearAuth]);

  const clearSessionMessage = useCallback(() => {
    setSessionMessage(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user: auth?.user ?? null,
        token: auth?.accessToken ?? null,
        isAuthenticated: Boolean(auth?.accessToken && auth?.user),
        sessionMessage,
        clearSessionMessage,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
