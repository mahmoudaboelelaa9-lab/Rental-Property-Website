import { apiClient } from "../../api/axiosClient";
import type { PagedResponse } from "../../types/responses/PagedResponse";
import type {
  CreatePropertyPayload,
  PropertyFilters,
  PropertyItem,
  PropertyStatus,
  UpdatePropertyPayload,
} from "./types";

export const propertiesApi = {
  async browse(filters?: PropertyFilters): Promise<PagedResponse<PropertyItem>> {
    const { data } = await apiClient.get<PagedResponse<PropertyItem>>("/properties", { params: filters });
    return data;
  },

  async getById(id: number): Promise<PropertyItem> {
    const { data } = await apiClient.get<PropertyItem>(`/properties/${id}`);
    return data;
  },

  async getLandlordProperties(): Promise<PropertyItem[]> {
    const { data } = await apiClient.get<PagedResponse<PropertyItem>>("/landlord/properties", {
      params: { pageNumber: 1, pageSize: 100 },
    });
    return data.items;
  },

  async createLandlordProperty(payload: CreatePropertyPayload): Promise<PropertyItem> {
    const { data } = await apiClient.post<PropertyItem>("/landlord/properties", payload);
    return data;
  },

  async updateLandlordProperty(id: number, payload: UpdatePropertyPayload): Promise<PropertyItem> {
    const { data } = await apiClient.put<PropertyItem>(`/landlord/properties/${id}`, payload);
    return data;
  },

  async removeLandlordProperty(id: number): Promise<{ message: string }> {
    const { data } = await apiClient.delete<{ message: string }>(`/landlord/properties/${id}`);
    return data;
  },

  async getAdminProperties(status?: string, search?: string): Promise<PropertyItem[]> {
    const { data } = await apiClient.get<PagedResponse<PropertyItem>>("/admin/properties", {
      params: {
        status: status || undefined,
        search: search || undefined,
        pageNumber: 1,
        pageSize: 100,
      },
    });
    return data.items;
  },

  async updateAdminStatus(id: number, status: PropertyStatus): Promise<PropertyItem> {
    const { data } = await apiClient.patch<PropertyItem>(`/admin/properties/${id}/status`, { status });
    return data;
  },

  async removeAdminProperty(id: number): Promise<{ message: string }> {
    const { data } = await apiClient.delete<{ message: string }>(`/admin/properties/${id}`);
    return data;
  },
};
