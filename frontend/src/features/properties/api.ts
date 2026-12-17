import { DEFAULT_PAGE_SIZE, OPTIONS_FETCH_PAGE_SIZE } from "../../constants/pagination";
import { apiClient } from "../../services/apis/client";
import type { PagedResponse } from "../../types/responses/PagedResponse";
import type {
  CreatePropertyPayload,
  PropertyFilters,
  PropertyItem,
  PropertyStatus,
  UpdatePropertyPayload,
} from "./types";

export const propertiesApi = {
  async browse(
    filters?: PropertyFilters,
    signal?: AbortSignal
  ): Promise<PagedResponse<PropertyItem>> {
    const { data } = await apiClient.get<PagedResponse<PropertyItem>>("/properties", {
      signal,
      params: filters,
    });
    return data;
  },

  async getById(id: number, signal?: AbortSignal): Promise<PropertyItem> {
    const { data } = await apiClient.get<PropertyItem>(`/properties/${id}`, { signal });
    return data;
  },

  async getLandlordPropertiesPaged(
    params?: { pageNumber?: number; pageSize?: number },
    signal?: AbortSignal
  ): Promise<PagedResponse<PropertyItem>> {
    const { data } = await apiClient.get<PagedResponse<PropertyItem>>("/landlord/properties", {
      signal,
      params: {
        pageNumber: params?.pageNumber ?? 1,
        pageSize: params?.pageSize ?? DEFAULT_PAGE_SIZE,
      },
    });
    return data;
  },

  async getLandlordProperties(signal?: AbortSignal): Promise<PropertyItem[]> {
    const res = await this.getLandlordPropertiesPaged(
      { pageNumber: 1, pageSize: OPTIONS_FETCH_PAGE_SIZE },
      signal
    );
    return res.items;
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

  async getAdminPropertiesPaged(
    params?: { status?: string; search?: string; pageNumber?: number; pageSize?: number },
    signal?: AbortSignal
  ): Promise<PagedResponse<PropertyItem>> {
    const { data } = await apiClient.get<PagedResponse<PropertyItem>>("/admin/properties", {
      signal,
      params: {
        status: params?.status || undefined,
        search: params?.search || undefined,
        pageNumber: params?.pageNumber ?? 1,
        pageSize: params?.pageSize ?? DEFAULT_PAGE_SIZE,
      },
    });
    return data;
  },

  async getAdminProperties(
    status?: string,
    search?: string,
    signal?: AbortSignal
  ): Promise<PropertyItem[]> {
    const res = await this.getAdminPropertiesPaged(
      { status, search, pageNumber: 1, pageSize: OPTIONS_FETCH_PAGE_SIZE },
      signal
    );
    return res.items;
  },

  async updateAdminStatus(id: number, status: PropertyStatus): Promise<PropertyItem> {
    const { data } = await apiClient.patch<PropertyItem>(`/admin/properties/${id}/status`, {
      status,
    });
    return data;
  },

  async removeAdminProperty(id: number): Promise<{ message: string }> {
    const { data } = await apiClient.delete<{ message: string }>(`/admin/properties/${id}`);
    return data;
  },
};
