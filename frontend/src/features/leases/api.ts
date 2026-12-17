import { apiClient } from "../../api/axiosClient";
import type { PagedResponse } from "../../types/responses/PagedResponse";
import type {
  AddOccupantPayload,
  LeaseDetail,
  LeaseOccupant,
  LeaseSummary,
  UpdateLeasePayload,
} from "./types";

export const leasesApi = {
  async getMyLeases(status?: string): Promise<LeaseSummary[]> {
    const { data } = await apiClient.get<PagedResponse<LeaseSummary>>("/leases/mine", {
      params: { status: status || undefined, pageNumber: 1, pageSize: 100 },
    });
    return data.items;
  },

  async getAllAdminLeases(params?: {
    status?: string;
    district?: string;
    q?: string;
  }): Promise<LeaseSummary[]> {
    const { data } = await apiClient.get<PagedResponse<LeaseSummary>>("/admin/leases", {
      params: {
        status: params?.status || undefined,
        district: params?.district || undefined,
        q: params?.q || undefined,
        pageNumber: 1,
        pageSize: 100,
      },
    });
    return data.items;
  },

  async getById(leaseId: number): Promise<LeaseDetail> {
    const { data } = await apiClient.get<LeaseDetail>(`/leases/${leaseId}`);
    return data;
  },

  async updateAsAdmin(leaseId: number, payload: UpdateLeasePayload): Promise<{ message: string }> {
    const { data } = await apiClient.put<{ message: string }>(`/admin/leases/${leaseId}`, payload);
    return data;
  },

  async getOccupants(leaseId: number): Promise<LeaseOccupant[]> {
    const { data } = await apiClient.get<LeaseOccupant[]>(`/leases/${leaseId}/occupants`);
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
