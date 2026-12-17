import { apiClient } from "../client";
import type { PagedResponse, PaginationQuery } from "../../../types/responses/PagedResponse";
import type {
  LandlordTenantDetail,
  LandlordTenantDirectoryItem,
  TenantDirectoryFilter,
} from "../../../types/dtos/TenantDirectoryDtos";

export const LandlordTenantAPIs = {
  async getTenants(
    params?: { filter?: TenantDirectoryFilter; search?: string } & PaginationQuery,
    signal?: AbortSignal
  ): Promise<PagedResponse<LandlordTenantDirectoryItem>> {
    const { data } = await apiClient.get<PagedResponse<LandlordTenantDirectoryItem>>(
      "/landlord/tenants",
      {
        params: {
          filter: params?.filter || "all",
          search: params?.search || undefined,
          pageNumber: params?.page ?? 1,
          pageSize: params?.pageSize ?? 20,
        },
        signal,
      }
    );
    return data;
  },

  async getTenantDetail(tenantId: number, signal?: AbortSignal): Promise<LandlordTenantDetail> {
    const { data } = await apiClient.get<LandlordTenantDetail>(`/landlord/tenants/${tenantId}`, {
      signal,
    });
    return data;
  },
};
