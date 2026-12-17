import { apiClient } from "../../api/axiosClient";
import type { PagedResult } from "../billing/types";
import type {
  AdminBansFilter,
  AdminComplaintsFilter,
  AdminPenaltiesFilter,
  BanRecord,
  ComplaintItem,
  ComplaintLeaseOption,
  CreateComplaintPayload,
  CreatePenaltyPayload,
  IssueBanPayload,
  PenaltyItem,
  TenantPenaltyTargets,
} from "./types";

export const governanceApi = {
  // === COMPLAINTS ===
  async fileComplaint(payload: CreateComplaintPayload): Promise<ComplaintItem> {
    const { data } = await apiClient.post<ComplaintItem>("/complaints", payload);
    return data;
  },

  async getMyComplaints(): Promise<ComplaintItem[]> {
    const { data } = await apiClient.get<PagedResult<ComplaintItem>>("/complaints/mine", {
      params: { pageNumber: 1, pageSize: 100 },
    });
    return data.items;
  },

  async getMyComplaintLeases(): Promise<ComplaintLeaseOption[]> {
    const { data } = await apiClient.get<ComplaintLeaseOption[]>("/complaints/my-leases");
    return data;
  },

  async getAdminComplaints(filters: AdminComplaintsFilter = {}): Promise<PagedResult<ComplaintItem>> {
    const { data } = await apiClient.get<PagedResult<ComplaintItem>>("/admin/complaints", {
      params: {
        status: filters.status || undefined,
        filedBy: filters.filedBy || undefined,
        district: filters.district || undefined,
        search: filters.search || undefined,
        page: filters.page ?? 1,
        pageSize: filters.pageSize ?? 20,
      },
    });
    return data;
  },

  async updateComplaintStatus(
    complaintId: number,
    status: "In Progress" | "Resolved" | "Dismissed"
  ): Promise<ComplaintItem> {
    const { data } = await apiClient.patch<ComplaintItem>(
      `/admin/complaints/${complaintId}/status`,
      { status }
    );
    return data;
  },

  // === PENALTIES ===
  async createPenalty(payload: CreatePenaltyPayload): Promise<PenaltyItem> {
    const { data } = await apiClient.post<PenaltyItem>("/admin/penalties", payload);
    return data;
  },

  async getAdminPenalties(filters: AdminPenaltiesFilter = {}): Promise<PagedResult<PenaltyItem>> {
    const { data } = await apiClient.get<PagedResult<PenaltyItem>>("/admin/penalties", {
      params: {
        recipientRole: filters.recipientRole || undefined,
        type: filters.type || undefined,
        source: filters.source || undefined,
        search: filters.search || undefined,
        page: filters.page ?? 1,
        pageSize: filters.pageSize ?? 20,
      },
    });
    return data;
  },

  async getMyPenalties(): Promise<PenaltyItem[]> {
    const { data } = await apiClient.get<PagedResult<PenaltyItem>>("/penalties/mine", {
      params: { pageNumber: 1, pageSize: 100 },
    });
    return data.items;
  },

  async getTenantPenaltyTargets(tenantId: number): Promise<TenantPenaltyTargets> {
    const { data } = await apiClient.get<TenantPenaltyTargets>(
      `/admin/penalties/tenant-targets/${tenantId}`
    );
    return data;
  },

  // === BANS ===
  async issueBan(payload: IssueBanPayload): Promise<BanRecord> {
    const { data } = await apiClient.post<BanRecord>("/admin/bans", payload);
    return data;
  },

  async getAdminBans(filters: AdminBansFilter = {}): Promise<PagedResult<BanRecord>> {
    const { data } = await apiClient.get<PagedResult<BanRecord>>("/admin/bans", {
      params: {
        activeOnly: filters.activeOnly === undefined ? undefined : filters.activeOnly,
        search: filters.search || undefined,
        page: filters.page ?? 1,
        pageSize: filters.pageSize ?? 20,
      },
    });
    return data;
  },

  async liftBan(userId: number): Promise<BanRecord> {
    const { data } = await apiClient.patch<BanRecord>(`/admin/bans/${userId}/lift`);
    return data;
  },
};
