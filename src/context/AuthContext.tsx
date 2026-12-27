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
  normalizeUserRole,
  saveAuthSession,
  subscribeAuthExpired,
  type AuthUser,
} from "../lib/apiClient";
import { authApi } from "../lib/siamuApi";
import { queryClient } from "../lib/queryClient";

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

function normalizeUser(
  raw: (Partial<AuthUser> & { role?: string }) | null | undefined
): AuthUser | null {
  if (!raw || typeof raw.email !== "string") return null;
  return {
    id: raw.id ?? "",
    nama: raw.nama ?? raw.email,
    email: raw.email,
    peran: normalizeUserRole(raw.peran ?? raw.role),
    kontak: raw.kontak ?? null,
    aktif: raw.aktif,
    createdAt: raw.createdAt,
  };
}

function extractUser(res: { user?: AuthUser } | AuthUser | null | undefined): AuthUser | null {
  if (!res) return null;
  if ("user" in res && res.user) return normalizeUser(res.user);
  return normalizeUser(res as AuthUser);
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
      queryClient.clear();
      setUser(null);
      setCheckingSession(false);
    });
    return unsub;
  }, [refreshProfile]);

  const login = useCallback(async (email: string, password: string) => {
    const data = await authApi.login({ email, password });
    const normalized = normalizeUser(data.user) ?? data.user;
    queryClient.clear();
    saveAuthSession({ user: normalized, tokens: data.tokens });
    setUser(normalized);
    return normalized;
  }, []);

  const register = useCallback(
    async (payload: {
      nama: string;
      email: string;
      password: string;
      kontak?: string;
    }) => {
      const data = await authApi.register(payload);
      const normalized = normalizeUser(data.user);
      if (data.tokens?.accessToken && normalized) {
        queryClient.clear();
        saveAuthSession({ user: normalized, tokens: data.tokens });
        setUser(normalized);
        return { user: normalized, autoLoggedIn: true };
      }
      return { user: normalized, autoLoggedIn: false };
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
      queryClient.clear();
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
