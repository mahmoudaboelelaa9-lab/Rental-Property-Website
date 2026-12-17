import { apiClient } from "../client";
import type { PagedResponse, PaginationQuery } from "../../../types/responses/PagedResponse";
import type {
  FlaggedPropertyItem,
  ForceDelistResponse,
  PropertySearchItem,
} from "../../../types/dtos/PropertySearchDtos";

export const AdminPropertyModerationAPIs = {
  async getFlagged(
    params?: {
      minComplaints?: number;
      status?: string;
      district?: string;
      search?: string;
    } & PaginationQuery,
    signal?: AbortSignal
  ): Promise<PagedResponse<FlaggedPropertyItem>> {
    const { data } = await apiClient.get<PagedResponse<FlaggedPropertyItem>>(
      "/admin/properties/flagged",
      {
        params: {
          minComplaints: params?.minComplaints ?? 1,
          status: params?.status || undefined,
          district: params?.district || undefined,
          search: params?.search || undefined,
          pageNumber: params?.page ?? 1,
          pageSize: params?.pageSize ?? 20,
        },
        signal,
      }
    );
    return data;
  },

  async approve(propertyId: number): Promise<PropertySearchItem> {
    const { data } = await apiClient.patch<PropertySearchItem>(
      `/admin/properties/${propertyId}/approve`
    );
    return data;
  },

  async reject(propertyId: number): Promise<PropertySearchItem> {
    const { data } = await apiClient.patch<PropertySearchItem>(
      `/admin/properties/${propertyId}/reject`
    );
    return data;
  },

  async forceDelist(propertyId: number, reason?: string): Promise<ForceDelistResponse> {
    const { data } = await apiClient.patch<ForceDelistResponse>(
      `/admin/properties/${propertyId}/force-delist`,
      { reason: reason?.trim() || null }
    );
    return data;
  },
};
