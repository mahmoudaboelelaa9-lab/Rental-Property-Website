export type UserRole = "Admin" | "Landlord" | "Tenant";

export interface AuthResponse {
  token: string;
  userId: number;
  fName: string;
  lName: string;
  fullName: string;
  userName: string;
  email: string;
  phone?: string | null;
  dateOfBirth?: string | null;
  role: UserRole;
  isBanned: boolean;
  isPermanentBan: boolean;
  banEndAt?: string | null;
}

export interface RegisterPendingResponse {
  message: string;
  email: string;
  expiresInMinutes: number;
}

export interface RegisterPayload {
  fName: string;
  lName: string;
  userName: string;
  email: string;
  password: string;
  phone?: string;
  dateOfBirth?: string;
  role: "Tenant" | "Landlord";
}

export interface VerifyOtpPayload {
  email: string;
  otpCode: string;
}

export interface LoginPayload {
  identifier: string;
  password: string;
}
