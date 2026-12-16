import { apiClient } from "../../api/axiosClient";
import type {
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

  async getAllUsers(role?: string, search?: string): Promise<UserListItem[]> {
    const { data } = await apiClient.get<UserListItem[]>("/admin/users", {
      params: { role: role || undefined, search: search || undefined },
    });
    return data;
  },

  async createAdmin(payload: CreateAdminPayload): Promise<UserListItem> {
    const { data } = await apiClient.post<UserListItem>(
      "/admin/users/admin",
      payload
    );
    return data;
  },
};
