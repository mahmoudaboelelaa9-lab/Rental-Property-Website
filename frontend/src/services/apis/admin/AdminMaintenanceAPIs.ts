import { apiClient } from "../client";
import type { PagedResponse, PaginationQuery } from "../../../types/responses/PagedResponse";
import type { MaintenanceRequest } from "../../../types/dtos/MaintenanceDtos";

export const AdminMaintenanceAPIs = {
  async getAllRequests(
    params?: { status?: string; district?: string; search?: string } & PaginationQuery,
    signal?: AbortSignal
  ): Promise<PagedResponse<MaintenanceRequest>> {
    const { data } = await apiClient.get<PagedResponse<MaintenanceRequest>>(
      "/admin/maintenance",
      {
        params: {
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
};
