import { apiClient } from "../client";
import type { PagedResponse, PaginationQuery } from "../../../types/responses/PagedResponse";
import type {
  CreateMaintenanceRequestPayload,
  MaintenanceLeaseOption,
  MaintenanceRequest,
  MaintenanceRequestDetail,
} from "../../../types/dtos/MaintenanceDtos";

export const TenantMaintenanceAPIs = {
  async getMyActiveLeases(signal?: AbortSignal): Promise<MaintenanceLeaseOption[]> {
    const { data } = await apiClient.get<MaintenanceLeaseOption[]>("/maintenance/my-leases", {
      signal,
    });
    return data;
  },

  async createRequest(payload: CreateMaintenanceRequestPayload): Promise<MaintenanceRequestDetail> {
    const { data } = await apiClient.post<MaintenanceRequestDetail>("/maintenance", payload);
    return data;
  },

  async getMyRequests(
    params?: { status?: string; search?: string } & PaginationQuery,
    signal?: AbortSignal
  ): Promise<PagedResponse<MaintenanceRequest>> {
    const { data } = await apiClient.get<PagedResponse<MaintenanceRequest>>("/maintenance/mine", {
      params: {
        status: params?.status || undefined,
        search: params?.search || undefined,
        pageNumber: params?.page ?? 1,
        pageSize: params?.pageSize ?? 20,
      },
      signal,
    });
    return data;
  },

  async getDetail(reqId: number, signal?: AbortSignal): Promise<MaintenanceRequestDetail> {
    const { data } = await apiClient.get<MaintenanceRequestDetail>(`/maintenance/${reqId}`, {
      signal,
    });
    return data;
  },

  async closeRequest(reqId: number): Promise<MaintenanceRequestDetail> {
    const { data } = await apiClient.patch<MaintenanceRequestDetail>(
      `/maintenance/${reqId}/close`,
      {}
    );
    return data;
  },
};
