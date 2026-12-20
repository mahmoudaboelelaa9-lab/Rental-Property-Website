import {
  DEFAULT_ADMIN_PAGE_SIZE,
  DEFAULT_PAGE_SIZE,
  OPTIONS_FETCH_PAGE_SIZE,
} from "../../../constants/pagination";
import { apiClient } from "../client";
import type { PagedResult } from "../../../types/dtos/BillingDtos";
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
} from "../../../types/dtos/GovernanceDtos";

export const governanceApi = {
  async fileComplaint(payload: CreateComplaintPayload): Promise<ComplaintItem> {
    const { data } = await apiClient.post<ComplaintItem>("/complaints", payload);
    return data;
  },

  async getMyComplaintsPaged(
    params?: {
      pageNumber?: number;
      pageSize?: number;
      direction?: "FiledByMe" | "FiledAgainstMe";
    },
    signal?: AbortSignal
  ): Promise<PagedResult<ComplaintItem>> {
    const { data } = await apiClient.get<PagedResult<ComplaintItem>>("/complaints/mine", {
      signal,
      params: {
        pageNumber: params?.pageNumber ?? 1,
        pageSize: params?.pageSize ?? DEFAULT_PAGE_SIZE,
        direction: params?.direction || undefined,
      },
    });
    return data;
  },

  async getMyComplaints(signal?: AbortSignal): Promise<ComplaintItem[]> {
    const res = await this.getMyComplaintsPaged(
      { pageNumber: 1, pageSize: OPTIONS_FETCH_PAGE_SIZE },
      signal
    );
    return res.items;
  },

  async getMyComplaintLeases(signal?: AbortSignal): Promise<ComplaintLeaseOption[]> {
    const { data } = await apiClient.get<ComplaintLeaseOption[]>("/complaints/my-leases", {
      signal,
    });
    return data;
  },

  async getAdminComplaints(
    filters: AdminComplaintsFilter = {},
    signal?: AbortSignal
  ): Promise<PagedResult<ComplaintItem>> {
    const { data } = await apiClient.get<PagedResult<ComplaintItem>>("/admin/complaints", {
      signal,
      params: {
        status: filters.status || undefined,
        filedBy: filters.filedBy || undefined,
        district: filters.district || undefined,
        search: filters.search || undefined,
        involvedUserId: filters.involvedUserId ?? undefined,
        page: filters.page ?? 1,
        pageSize: filters.pageSize ?? DEFAULT_ADMIN_PAGE_SIZE,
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

  async createPenalty(payload: CreatePenaltyPayload): Promise<PenaltyItem> {
    const { data } = await apiClient.post<PenaltyItem>("/admin/penalties", payload);
    return data;
  },

  async getAdminPenalties(
    filters: AdminPenaltiesFilter = {},
    signal?: AbortSignal
  ): Promise<PagedResult<PenaltyItem>> {
    const { data } = await apiClient.get<PagedResult<PenaltyItem>>("/admin/penalties", {
      signal,
      params: {
        recipientRole: filters.recipientRole || undefined,
        type: filters.type || undefined,
        source: filters.source || undefined,
        search: filters.search || undefined,
        page: filters.page ?? 1,
        pageSize: filters.pageSize ?? DEFAULT_ADMIN_PAGE_SIZE,
      },
    });
    return data;
  },

  async getMyPenaltiesPaged(
    params?: { pageNumber?: number; pageSize?: number },
    signal?: AbortSignal
  ): Promise<PagedResult<PenaltyItem>> {
    const { data } = await apiClient.get<PagedResult<PenaltyItem>>("/penalties/mine", {
      signal,
      params: {
        pageNumber: params?.pageNumber ?? 1,
        pageSize: params?.pageSize ?? DEFAULT_PAGE_SIZE,
      },
    });
    return data;
  },

  async getMyPenalties(signal?: AbortSignal): Promise<PenaltyItem[]> {
    const res = await this.getMyPenaltiesPaged(
      { pageNumber: 1, pageSize: OPTIONS_FETCH_PAGE_SIZE },
      signal
    );
    return res.items;
  },

  async getTenantPenaltyTargets(
    tenantId: number,
    signal?: AbortSignal
  ): Promise<TenantPenaltyTargets> {
    const { data } = await apiClient.get<TenantPenaltyTargets>(
      `/admin/penalties/tenant-targets/${tenantId}`,
      { signal }
    );
    return data;
  },

  async issueBan(payload: IssueBanPayload): Promise<BanRecord> {
    const { data } = await apiClient.post<BanRecord>("/admin/bans", payload);
    return data;
  },

  async getAdminBans(
    filters: AdminBansFilter = {},
    signal?: AbortSignal
  ): Promise<PagedResult<BanRecord>> {
    const { data } = await apiClient.get<PagedResult<BanRecord>>("/admin/bans", {
      signal,
      params: {
        activeOnly: filters.activeOnly === undefined ? undefined : filters.activeOnly,
        search: filters.search || undefined,
        page: filters.page ?? 1,
        pageSize: filters.pageSize ?? DEFAULT_ADMIN_PAGE_SIZE,
      },
    });
    return data;
  },

  async liftBan(userId: number): Promise<BanRecord> {
    const { data } = await apiClient.patch<BanRecord>(`/admin/bans/${userId}/lift`);
    return data;
  },
};
