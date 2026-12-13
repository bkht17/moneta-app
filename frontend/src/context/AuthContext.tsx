import { useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

import { api, tokens } from "../lib/api";
import { clearSignupSource, signupSource } from "../lib/signupSource";
import type { User } from "../lib/types";

interface AuthState {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (fullName: string, email: string, password: string) => Promise<void>;
  logout: () => void;
  deleteAccount: () => Promise<void>;
  updateName: (fullName: string) => Promise<void>;
  requestEmailChange: (newEmail: string, password: string) => Promise<void>;
  confirmEmailChange: (token: string) => Promise<User>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(Boolean(tokens.access));

  const logout = useCallback(() => {
    tokens.clear();
    setUser(null);
    queryClient.clear();
  }, [queryClient]);

  useEffect(() => {
    if (!tokens.access) return;
    api
      .get<User>("/auth/me/")
      .then(({ data }) => setUser(data))
      .catch(() => logout())
      .finally(() => setLoading(false));
  }, [logout]);

  useEffect(() => {
    window.addEventListener("moneta:logout", logout);
    return () => window.removeEventListener("moneta:logout", logout);
  }, [logout]);

  const login = async (email: string, password: string) => {
    const { data } = await api.post("/auth/login/", { email, password });
    tokens.set(data.access, data.refresh);
    const me = await api.get<User>("/auth/me/");
    setUser(me.data);
  };

  const register = async (fullName: string, email: string, password: string) => {
    const { data } = await api.post("/auth/register/", {
      full_name: fullName,
      email,
      password,
      source: signupSource(),
    });
    tokens.set(data.access, data.refresh);
    clearSignupSource();
    setUser(data.user);
  };

  const deleteAccount = async () => {
    await api.delete("/auth/me/");
    logout();
  };

  const updateName = async (fullName: string) => {
    const { data } = await api.patch<User>("/auth/me/", { full_name: fullName });
    setUser(data);
  };

  const requestEmailChange = async (newEmail: string, password: string) => {
    const { data } = await api.post<{ pending_email: string }>("/auth/me/email/", {
      new_email: newEmail,
      password,
    });
    setUser((current) => (current ? { ...current, pending_email: data.pending_email } : current));
  };

  const confirmEmailChange = async (token: string) => {
    const { data } = await api.post<User>("/auth/me/email/confirm/", { token });
    // Only update the signed-in user if the link was for them.
    setUser((current) => (current && current.id === data.id ? data : current));
    return data;
  };

  const changePassword = async (currentPassword: string, newPassword: string) => {
    const { data } = await api.post<{ access: string; refresh: string }>("/auth/me/password/", {
      current_password: currentPassword,
      new_password: newPassword,
    });
    tokens.set(data.access, data.refresh);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        logout,
        deleteAccount,
        updateName,
        requestEmailChange,
        confirmEmailChange,
        changePassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
