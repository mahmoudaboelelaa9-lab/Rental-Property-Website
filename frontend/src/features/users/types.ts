import type { UserRole } from "../auth/types";

export interface UserReviewItem {
  reviewerId: number;
  reviewerName: string;
  rate: number;
  comment?: string | null;
  createdAt: string;
}

export interface UserProfile {
  userId: number;
  fName: string;
  lName: string;
  fullName: string;
  userName: string;
  email: string;
  phone?: string | null;
  dateOfBirth?: string | null;
  age?: number | null;
  role: UserRole;
  accountStatus: string;
  isBanned: boolean;
  banEndAt?: string | null;
  isPermanentBan: boolean;
  reviewCount: number;
  avgRating: number;
  recentReviews: UserReviewItem[];
}

export interface UserListItem {
  userId: number;
  fullName: string;
  userName: string;
  email: string;
  phone?: string | null;
  role: UserRole;
  accountStatus: string;
  isBanned: boolean;
  banEndAt?: string | null;
  isPermanentBan: boolean;
  priorPenaltyCount: number;
  nonBanPenaltyCount: number;
  avgRating?: number | null;
  reviewCount?: number | null;
}

export interface AdminUsersFilter {
  role?: string;
  status?: string;
  isBanned?: boolean;
  search?: string;
  page?: number;
  pageSize?: number;
}

export interface UpdateProfilePayload {
  fName: string;
  lName: string;
  userName: string;
  phone?: string | null;
  dateOfBirth?: string | null;
}

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
}

export interface CreateAdminPayload {
  fName: string;
  lName: string;
  userName: string;
  email: string;
  password: string;
  phone?: string;
  dateOfBirth?: string;
  role?: "Admin" | "Landlord";
}

export type AdminManageableStatus = "Active" | "Suspended" | "Deactivated";
