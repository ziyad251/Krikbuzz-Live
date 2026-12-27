import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { api } from "../services/api";
import type { AuthResponse, AuthUser } from "../types/auth";

interface AuthContextValue {
  user: AuthUser | null;
  login(email: string, password: string): Promise<void>;
  signup(name: string, email: string, password: string): Promise<void>;
  logout(): void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => {
    const saved = localStorage.getItem("krikbuzz_user");
    if (!saved) {
      return null;
    }
    try {
      return JSON.parse(saved) as AuthUser;
    } catch {
      localStorage.removeItem("krikbuzz_user");
      localStorage.removeItem("krikbuzz_token");
      return null;
    }
  });

  async function persistAuth(response: AuthResponse) {
    localStorage.setItem("krikbuzz_token", response.token);
    localStorage.setItem("krikbuzz_user", JSON.stringify(response.user));
    setUser(response.user);
  }

  const value = useMemo<AuthContextValue>(() => ({
    user,
    async login(email, password) {
      const { data } = await api.post<AuthResponse>("/api/auth/login", { email, password });
      await persistAuth(data);
    },
    async signup(name, email, password) {
      const { data } = await api.post<AuthResponse>("/api/auth/signup", { name, email, password });
      await persistAuth(data);
    },
    logout() {
      localStorage.removeItem("krikbuzz_token");
      localStorage.removeItem("krikbuzz_user");
      setUser(null);
    }
  }), [user]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}
