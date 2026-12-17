import { apiClient } from "../../api/axiosClient";
import type { PagedResult } from "../billing/types";
import type {
  AdminManageableStatus,
  AdminUsersFilter,
  ChangePasswordPayload,
  CreateAdminPayload,
  UpdateProfilePayload,
  UserListItem,
  UserProfile,
} from "./types";

export const usersApi = {
  async getMe(): Promise<UserProfile> {
    const { data } = await apiClient.get<UserProfile>("/users/me");
    return data;
  },

  async getById(id: number): Promise<UserProfile> {
    const { data } = await apiClient.get<UserProfile>(`/users/${id}`);
    return data;
  },

  async updateMe(payload: UpdateProfilePayload): Promise<UserProfile> {
    const { data } = await apiClient.put<UserProfile>("/users/me", payload);
    return data;
  },

  async changePassword(payload: ChangePasswordPayload): Promise<{ message: string }> {
    const { data } = await apiClient.put<{ message: string }>("/users/me/password", payload);
    return data;
  },

  async getAllUsers(filters: AdminUsersFilter = {}): Promise<PagedResult<UserListItem>> {
    const { data } = await apiClient.get<PagedResult<UserListItem>>("/admin/users", {
      params: {
        role: filters.role || undefined,
        status: filters.status || undefined,
        isBanned: filters.isBanned === undefined ? undefined : filters.isBanned,
        search: filters.search || undefined,
        page: filters.page ?? 1,
        pageSize: filters.pageSize ?? 25,
      },
    });
    return data;
  },

  async createAdmin(payload: CreateAdminPayload): Promise<UserListItem> {
    const { data } = await apiClient.post<UserListItem>("/admin/users/admin", {
      ...payload,
      role: "Admin",
    });
    return data;
  },

  async updateUserStatus(userId: number, status: AdminManageableStatus): Promise<UserListItem> {
    const { data } = await apiClient.patch<UserListItem>(`/admin/users/${userId}/status`, {
      status,
    });
    return data;
  },
};
