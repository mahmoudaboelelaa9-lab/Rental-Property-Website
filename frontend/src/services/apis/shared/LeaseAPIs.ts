import { DEFAULT_PAGE_SIZE, OPTIONS_FETCH_PAGE_SIZE } from "../../../constants/pagination";
import { apiClient } from "../client";
import type { PagedResponse } from "../../../types/responses/PagedResponse";
import type {
  AddOccupantPayload,
  LeaseDetail,
  LeaseOccupant,
  LeaseSummary,
  UpdateLeasePayload,
} from "../../../types/dtos/LeaseDtos";

export const leasesApi = {
  async getMyLeasesPaged(
    params?: { status?: string; pageNumber?: number; pageSize?: number },
    signal?: AbortSignal
  ): Promise<PagedResponse<LeaseSummary>> {
    const { data } = await apiClient.get<PagedResponse<LeaseSummary>>("/leases/mine", {
      signal,
      params: {
        status: params?.status || undefined,
        pageNumber: params?.pageNumber ?? 1,
        pageSize: params?.pageSize ?? DEFAULT_PAGE_SIZE,
      },
    });
    return data;
  },

  async getMyLeases(status?: string, signal?: AbortSignal): Promise<LeaseSummary[]> {
    const res = await this.getMyLeasesPaged(
      { status, pageNumber: 1, pageSize: OPTIONS_FETCH_PAGE_SIZE },
      signal
    );
    return res.items;
  },

  async getAllAdminLeasesPaged(
    params?: {
      status?: string;
      district?: string;
      q?: string;
      pageNumber?: number;
      pageSize?: number;
    },
    signal?: AbortSignal
  ): Promise<PagedResponse<LeaseSummary>> {
    const { data } = await apiClient.get<PagedResponse<LeaseSummary>>("/admin/leases", {
      signal,
      params: {
        status: params?.status || undefined,
        district: params?.district || undefined,
        q: params?.q || undefined,
        pageNumber: params?.pageNumber ?? 1,
        pageSize: params?.pageSize ?? DEFAULT_PAGE_SIZE,
      },
    });
    return data;
  },

  async getAllAdminLeases(
    params?: { status?: string; district?: string; q?: string },
    signal?: AbortSignal
  ): Promise<LeaseSummary[]> {
    const res = await this.getAllAdminLeasesPaged(
      { ...params, pageNumber: 1, pageSize: OPTIONS_FETCH_PAGE_SIZE },
      signal
    );
    return res.items;
  },

  async getById(leaseId: number, signal?: AbortSignal): Promise<LeaseDetail> {
    const { data } = await apiClient.get<LeaseDetail>(`/leases/${leaseId}`, { signal });
    return data;
  },

  async updateAsAdmin(leaseId: number, payload: UpdateLeasePayload): Promise<{ message: string }> {
    const { data } = await apiClient.put<{ message: string }>(`/admin/leases/${leaseId}`, payload);
    return data;
  },

  async getOccupants(leaseId: number, signal?: AbortSignal): Promise<LeaseOccupant[]> {
    const { data } = await apiClient.get<LeaseOccupant[]>(`/leases/${leaseId}/occupants`, {
      signal,
    });
    return data;
  },

  async addOccupant(leaseId: number, payload: AddOccupantPayload): Promise<LeaseOccupant> {
    const { data } = await apiClient.post<LeaseOccupant>(`/leases/${leaseId}/occupants`, payload);
    return data;
  },

  async updateOccupant(
    leaseId: number,
    occupantNo: number,
    payload: AddOccupantPayload
  ): Promise<LeaseOccupant> {
    const { data } = await apiClient.put<LeaseOccupant>(
      `/leases/${leaseId}/occupants/${occupantNo}`,
      payload
    );
    return data;
  },

  async removeOccupant(leaseId: number, occupantNo: number): Promise<{ message: string }> {
    const { data } = await apiClient.delete<{ message: string }>(
      `/leases/${leaseId}/occupants/${occupantNo}`
    );
    return data;
  },

  async requestLeaseTermination(leaseId: number): Promise<LeaseDetail> {
    const { data } = await apiClient.patch<LeaseDetail>(`/leases/${leaseId}/request-termination`);
    return data;
  },

  async cancelLeaseTerminationRequest(leaseId: number): Promise<LeaseDetail> {
    const { data } = await apiClient.patch<LeaseDetail>(
      `/leases/${leaseId}/cancel-termination-request`
    );
    return data;
  },

  async approveLeaseTermination(leaseId: number): Promise<LeaseDetail> {
    const { data } = await apiClient.patch<LeaseDetail>(
      `/admin/leases/${leaseId}/approve-termination`
    );
    return data;
  },

  async rejectLeaseTermination(leaseId: number): Promise<LeaseDetail> {
    const { data } = await apiClient.patch<LeaseDetail>(
      `/admin/leases/${leaseId}/reject-termination`
    );
    return data;
  },

  async terminate(leaseId: number): Promise<LeaseDetail> {
    const { data } = await apiClient.patch<LeaseDetail>(`/leases/${leaseId}/terminate`);
    return data;
  },
};
