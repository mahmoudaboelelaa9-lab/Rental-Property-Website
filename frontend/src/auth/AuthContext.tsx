import React, { createContext, useContext, useState } from "react";
import { BAN_STORAGE_KEY } from "../api/axiosClient";
import { authApi } from "../features/auth/api";
import type {
  AuthResponse,
  LoginPayload,
  RegisterPayload,
  RegisterPendingResponse,
  VerifyOtpPayload,
} from "../features/auth/types";

interface AuthContextValue {
  user: AuthResponse | null;
  isAuthenticated: boolean;
  login: (payload: LoginPayload) => Promise<AuthResponse>;
  register: (payload: RegisterPayload) => Promise<RegisterPendingResponse>;
  verifyOtp: (payload: VerifyOtpPayload) => Promise<AuthResponse>;
  resendOtp: (email: string) => Promise<{ message: string }>;
  updateStoredUser: (partial: Partial<AuthResponse>) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function loadStoredUser(): AuthResponse | null {
  try {
    const raw = localStorage.getItem("user");
    const token = localStorage.getItem("token");
    if (!raw || !token) return null;
    return JSON.parse(raw) as AuthResponse;
  } catch {
    return null;
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthResponse | null>(loadStoredUser);

  const persistAuth = (data: AuthResponse) => {
    sessionStorage.removeItem(BAN_STORAGE_KEY);
    localStorage.setItem("token", data.token);
    localStorage.setItem("user", JSON.stringify(data));
    setUser(data);
  };

  const login = async (payload: LoginPayload) => {
    const data = await authApi.login(payload);
    persistAuth(data);
    return data;
  };

  const register = async (payload: RegisterPayload) => {
    return await authApi.register(payload);
  };

  const verifyOtp = async (payload: VerifyOtpPayload) => {
    const data = await authApi.verifyOtp(payload);
    persistAuth(data);
    return data;
  };

  const resendOtp = async (email: string) => {
    return await authApi.resendOtp(email);
  };

  const updateStoredUser = (partial: Partial<AuthResponse>) => {
    setUser((prev) => {
      if (!prev) return prev;
      const updated = { ...prev, ...partial };
      localStorage.setItem("user", JSON.stringify(updated));
      return updated;
    });
  };

  const logout = async () => {
    const token = localStorage.getItem("token");
    if (token) {
      try {
        await authApi.logout();
      } catch {
        // Ignore server errors on best-effort logout (e.g., already expired token)
      }
    }
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    sessionStorage.removeItem(BAN_STORAGE_KEY);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        login,
        register,
        verifyOtp,
        resendOtp,
        updateStoredUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
