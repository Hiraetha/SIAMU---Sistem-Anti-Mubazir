import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  clearAuthSession,
  getAccessToken,
  getRefreshToken,
  getStoredUser,
  saveAuthSession,
  subscribeAuthExpired,
  type AuthUser,
} from "../lib/apiClient";
import { authApi } from "../lib/siamuApi";

interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isOwner: boolean;
  isStaff: boolean;
  checkingSession: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  register: (payload: {
    nama: string;
    email: string;
    password: string;
    kontak?: string;
  }) => Promise<{ user: AuthUser | null; autoLoggedIn: boolean }>;
  logout: (allDevices?: boolean) => Promise<void>;
  refreshProfile: () => Promise<AuthUser | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function extractUser(res: { user?: AuthUser } | AuthUser | null | undefined): AuthUser | null {
  if (!res) return null;
  if ("user" in res && res.user) return res.user;
  if ("email" in res && typeof res.email === "string") return res as AuthUser;
  return null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => {
    const token = getAccessToken();
    return token ? getStoredUser() : null;
  });
  const [checkingSession, setCheckingSession] = useState<boolean>(() =>
    Boolean(getAccessToken())
  );

  const refreshProfile = useCallback(async (): Promise<AuthUser | null> => {
    const token = getAccessToken();
    if (!token) {
      setUser(null);
      setCheckingSession(false);
      return null;
    }

    setCheckingSession(true);
    try {
      const res = await authApi.me();
      const loadedUser = extractUser(res);
      if (loadedUser) {
        saveAuthSession({ user: loadedUser });
        setUser(loadedUser);
        return loadedUser;
      }
      return getStoredUser();
    } catch {
      if (!getAccessToken()) {
        setUser(null);
        return null;
      }
      // Keep stored user if network temporarily offline while token exists
      const fallback = getStoredUser();
      setUser(fallback);
      return fallback;
    } finally {
      setCheckingSession(false);
    }
  }, []);

  useEffect(() => {
    void refreshProfile();
    const unsub = subscribeAuthExpired(() => {
      setUser(null);
      setCheckingSession(false);
    });
    return unsub;
  }, [refreshProfile]);

  const login = useCallback(async (email: string, password: string) => {
    const data = await authApi.login({ email, password });
    saveAuthSession({ user: data.user, tokens: data.tokens });
    setUser(data.user);
    return data.user;
  }, []);

  const register = useCallback(
    async (payload: {
      nama: string;
      email: string;
      password: string;
      kontak?: string;
    }) => {
      const data = await authApi.register(payload);
      if (data.tokens?.accessToken && data.user) {
        saveAuthSession({ user: data.user, tokens: data.tokens });
        setUser(data.user);
        return { user: data.user, autoLoggedIn: true };
      }
      return { user: data.user ?? null, autoLoggedIn: false };
    },
    []
  );

  const logout = useCallback(async (allDevices = false) => {
    const refreshToken = getRefreshToken() ?? undefined;
    try {
      if (getAccessToken()) {
        await authApi.logout({ refreshToken, all: allDevices });
      }
    } catch {
      // Clear local session even if server logout fails
    } finally {
      clearAuthSession();
      setUser(null);
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user && getAccessToken()),
      isOwner: user?.peran === "pemilik",
      isStaff: user?.peran === "staf",
      checkingSession,
      login,
      register,
      logout,
      refreshProfile,
    }),
    [user, checkingSession, login, register, logout, refreshProfile]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
