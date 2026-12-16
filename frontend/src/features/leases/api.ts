import { apiClient } from "../../api/axiosClient";
import type {
  AddOccupantPayload,
  LeaseDetail,
  LeaseOccupant,
  LeaseSummary,
  UpdateLeasePayload,
} from "./types";

export const leasesApi = {
  async getMyLeases(): Promise<LeaseSummary[]> {
    const { data } = await apiClient.get<LeaseSummary[]>("/leases/mine");
    return data;
  },

  async getAllAdminLeases(): Promise<LeaseSummary[]> {
    const { data } = await apiClient.get<LeaseSummary[]>("/admin/leases");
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

  async terminate(leaseId: number): Promise<{ message: string; status: string; propertyStatus: string }> {
    const { data } = await apiClient.put<{ message: string; status: string; propertyStatus: string }>(
      `/leases/${leaseId}/terminate`
    );
    return data;
  },
};
