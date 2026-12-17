import { apiClient } from "../../api/axiosClient";
import type {
  AddOccupantPayload,
  LeaseDetail,
  LeaseOccupant,
  LeaseSummary,
  UpdateLeasePayload,
} from "./types";

export const leasesApi = {
  async getMyLeases(status?: string): Promise<LeaseSummary[]> {
    const { data } = await apiClient.get<LeaseSummary[]>("/leases/mine", {
      params: { status: status || undefined },
    });
    return data;
  },

  async getAllAdminLeases(status?: string): Promise<LeaseSummary[]> {
    const { data } = await apiClient.get<LeaseSummary[]>("/admin/leases", {
      params: { status: status || undefined },
    });
    return data;
  },

  async getById(leaseId: number): Promise<LeaseDetail> {
    const { data } = await apiClient.get<LeaseDetail>(`/leases/${leaseId}`);
    return data;
  },

  async updateAsAdmin(leaseId: number, payload: UpdateLeasePayload): Promise<{ message: string }> {
    const { data } = await apiClient.put<{ message: string }>(`/admin/leases/${leaseId}`, payload);
    return data;
  },

  async addOccupant(leaseId: number, payload: AddOccupantPayload): Promise<LeaseOccupant> {
    const { data } = await apiClient.post<LeaseOccupant>(`/leases/${leaseId}/occupants`, payload);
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
