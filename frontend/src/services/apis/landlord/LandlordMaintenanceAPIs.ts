import { apiClient } from "../client";
import type { PagedResponse, PaginationQuery } from "../../../types/responses/PagedResponse";
import type {
  LinkableServiceOrderOption,
  MaintenanceRequest,
  MaintenanceRequestDetail,
  MaintenanceResolveResponse,
  ResolveMaintenanceExternalPayload,
  ResolveMaintenanceInternalPayload,
  StartMaintenancePayload,
  UpdateMaintenancePayload,
} from "../../../types/dtos/MaintenanceDtos";

export const LandlordMaintenanceAPIs = {
  async getRequests(
    params?: { status?: string; propertyId?: number; search?: string } & PaginationQuery,
    signal?: AbortSignal
  ): Promise<PagedResponse<MaintenanceRequest>> {
    const { data } = await apiClient.get<PagedResponse<MaintenanceRequest>>(
      "/landlord/maintenance",
      {
        params: {
          status: params?.status || undefined,
          propertyId: params?.propertyId || undefined,
          search: params?.search || undefined,
          pageNumber: params?.page ?? 1,
          pageSize: params?.pageSize ?? 20,
        },
        signal,
      }
    );
    return data;
  },

  async getDetail(reqId: number, signal?: AbortSignal): Promise<MaintenanceRequestDetail> {
    const { data } = await apiClient.get<MaintenanceRequestDetail>(`/maintenance/${reqId}`, {
      signal,
    });
    return data;
  },

  async getLinkableServiceOrders(
    reqId?: number,
    signal?: AbortSignal
  ): Promise<LinkableServiceOrderOption[]> {
    const { data } = await apiClient.get<LinkableServiceOrderOption[]>(
      "/landlord/maintenance/service-orders",
      {
        params: { reqId: reqId ?? undefined },
        signal,
      }
    );
    return data;
  },

  async startWork(
    reqId: number,
    payload: StartMaintenancePayload
  ): Promise<MaintenanceRequestDetail> {
    const { data } = await apiClient.patch<MaintenanceRequestDetail>(
      `/landlord/maintenance/${reqId}/start`,
      payload
    );
    return data;
  },

  async updateRequest(
    reqId: number,
    payload: UpdateMaintenancePayload
  ): Promise<MaintenanceRequestDetail> {
    const { data } = await apiClient.patch<MaintenanceRequestDetail>(
      `/landlord/maintenance/${reqId}`,
      payload
    );
    return data;
  },

  async resolveInternal(
    reqId: number,
    payload: ResolveMaintenanceInternalPayload
  ): Promise<MaintenanceResolveResponse> {
    const { data } = await apiClient.post<MaintenanceResolveResponse>(
      `/landlord/maintenance/${reqId}/resolve-internal`,
      payload
    );
    return data;
  },

  async resolveExternal(
    reqId: number,
    payload: ResolveMaintenanceExternalPayload
  ): Promise<MaintenanceResolveResponse> {
    const { data } = await apiClient.post<MaintenanceResolveResponse>(
      `/landlord/maintenance/${reqId}/resolve-external`,
      payload
    );
    return data;
  },
};
