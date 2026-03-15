import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from "react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
const TOKEN_KEY = "omniflow_token";

export interface AuthUser {
  id: string;
  email: string | null;
  firstName: string | null;
  lastName: string | null;
  profileImageUrl: string | null;
  customAvatarUrl?: string | null;
  role: string;
  phoneNumber?: string | null;
  companyName?: string | null;
  birthDate?: string | null;
  profileCompleted?: boolean;
  emailVerified?: boolean;
  phoneVerified?: boolean;
  authProviders?: string[];
}

interface AuthState {
  user: AuthUser | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
}

interface AuthContextValue extends AuthState {
  login: (token: string, user: AuthUser) => void;
  logout: () => void;
  getToken: () => string | null;
  updateUser: (updates: Partial<AuthUser>) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function getTokenScope(token: string): string | null {
  try {
    const payload = JSON.parse(atob(token.split(".")[1]));
    return payload.scope ?? null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({
    user: null,
    token: null,
    isLoading: true,
    isAuthenticated: false,
  });

  useEffect(() => {
    const stored = localStorage.getItem(TOKEN_KEY);
    if (!stored) {
      setState(s => ({ ...s, isLoading: false }));
      return;
    }

    const scope = getTokenScope(stored);

    if (scope === "GLOBAL") {
      fetch(`${BASE}/api/internal-admin/me`, {
        headers: { Authorization: `Bearer ${stored}` },
      })
        .then(r => r.ok ? r.json() : Promise.reject(r.status))
        .then(data => {
          const adminUser: AuthUser = {
            id: String(data.id ?? "superadmin"),
            email: data.email ?? null,
            firstName: "Super",
            lastName: "Admin",
            profileImageUrl: null,
            role: "admin",
          };
          setState({ user: adminUser, token: stored, isLoading: false, isAuthenticated: true });
        })
        .catch(() => {
          localStorage.removeItem(TOKEN_KEY);
          setState({ user: null, token: null, isLoading: false, isAuthenticated: false });
        });
      return;
    }

    fetch(`${BASE}/api/auth/user`, {
      headers: { Authorization: `Bearer ${stored}` },
    })
      .then(r => r.json())
      .then(data => {
        if (data.user) {
          setState({ user: data.user, token: stored, isLoading: false, isAuthenticated: true });
        } else {
          localStorage.removeItem(TOKEN_KEY);
          setState({ user: null, token: null, isLoading: false, isAuthenticated: false });
        }
      })
      .catch(() => {
        localStorage.removeItem(TOKEN_KEY);
        setState({ user: null, token: null, isLoading: false, isAuthenticated: false });
      });
  }, []);

  const login = useCallback((token: string, user: AuthUser) => {
    localStorage.setItem(TOKEN_KEY, token);
    setState({ user, token, isLoading: false, isAuthenticated: true });
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setState({ user: null, token: null, isLoading: false, isAuthenticated: false });
  }, []);

  const getToken = useCallback(() => localStorage.getItem(TOKEN_KEY), []);

  const updateUser = useCallback((updates: Partial<AuthUser>) => {
    setState(s => s.user ? { ...s, user: { ...s.user, ...updates } } : s);
  }, []);

  return (
    <AuthContext.Provider value={{ ...state, login, logout, getToken, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
