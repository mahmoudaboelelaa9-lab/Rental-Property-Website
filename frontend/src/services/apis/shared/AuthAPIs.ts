import { apiClient } from "../client";
import type {
  AuthResponse,
  LoginPayload,
  RegisterPayload,
  RegisterPendingResponse,
  VerifyOtpPayload,
} from "../../../types/dtos/AuthDtos";

export const authApi = {
  async login(payload: LoginPayload): Promise<AuthResponse> {
    const { data } = await apiClient.post<AuthResponse>("/auth/login", payload);
    return data;
  },

  async register(payload: RegisterPayload): Promise<RegisterPendingResponse> {
    const { data } = await apiClient.post<RegisterPendingResponse>("/auth/register", payload);
    return data;
  },

  async verifyOtp(payload: VerifyOtpPayload): Promise<AuthResponse> {
    const { data } = await apiClient.post<AuthResponse>("/auth/verify-otp", payload);
    return data;
  },

  async resendOtp(email: string): Promise<{ message: string }> {
    const { data } = await apiClient.post<{ message: string }>("/auth/resend-otp", { email });
    return data;
  },

  async logout(): Promise<{ message: string }> {
    const { data } = await apiClient.post<{ message: string }>("/auth/logout");
    return data;
  },
};
