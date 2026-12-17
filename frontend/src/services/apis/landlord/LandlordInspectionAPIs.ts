import { apiClient } from "../client";
import type { PagedResponse, PaginationQuery } from "../../../types/responses/PagedResponse";
import type {
  CreateInspectionReportPayload,
  DamageRecord,
  DamageRecordInputPayload,
  DepositSettlementResult,
  EligibleInspectionLease,
  FinalizeDepositSettlementPayload,
  InspectionReportDetail,
  InspectionReportListItem,
} from "../../../types/dtos/InspectionDtos";

export const LandlordInspectionAPIs = {
  async getEligibleLeases(signal?: AbortSignal): Promise<EligibleInspectionLease[]> {
    const { data } = await apiClient.get<EligibleInspectionLease[]>(
      "/landlord/inspections/eligible-leases",
      { signal }
    );
    return data;
  },

  async getInspections(
    params?: { finalized?: boolean; search?: string } & PaginationQuery,
    signal?: AbortSignal
  ): Promise<PagedResponse<InspectionReportListItem>> {
    const { data } = await apiClient.get<PagedResponse<InspectionReportListItem>>(
      "/landlord/inspections",
      {
        params: {
          finalized: params?.finalized === undefined ? undefined : params.finalized,
          search: params?.search || undefined,
          pageNumber: params?.page ?? 1,
          pageSize: params?.pageSize ?? 20,
        },
        signal,
      }
    );
    return data;
  },

  async createReport(payload: CreateInspectionReportPayload): Promise<InspectionReportDetail> {
    const { data } = await apiClient.post<InspectionReportDetail>(
      "/landlord/inspections",
      payload
    );
    return data;
  },

  async getByReportId(reportId: number, signal?: AbortSignal): Promise<InspectionReportDetail> {
    const { data } = await apiClient.get<InspectionReportDetail>(`/inspections/${reportId}`, {
      signal,
    });
    return data;
  },

  async getByLeaseId(leaseId: number, signal?: AbortSignal): Promise<InspectionReportDetail> {
    const { data } = await apiClient.get<InspectionReportDetail>(`/inspections/lease/${leaseId}`, {
      signal,
    });
    return data;
  },

  async addDamage(
    reportId: number,
    payload: DamageRecordInputPayload
  ): Promise<DamageRecord> {
    const { data } = await apiClient.post<DamageRecord>(
      `/landlord/inspections/${reportId}/damages`,
      payload
    );
    return data;
  },

  async updateDamage(
    reportId: number,
    itemNo: number,
    payload: DamageRecordInputPayload
  ): Promise<DamageRecord> {
    const { data } = await apiClient.put<DamageRecord>(
      `/landlord/inspections/${reportId}/damages/${itemNo}`,
      payload
    );
    return data;
  },

  async deleteDamage(reportId: number, itemNo: number): Promise<void> {
    await apiClient.delete(`/landlord/inspections/${reportId}/damages/${itemNo}`);
  },

  async convertDamageToMaintenance(reportId: number, itemNo: number): Promise<DamageRecord> {
    const { data } = await apiClient.post<DamageRecord>(
      `/landlord/inspections/${reportId}/damages/${itemNo}/to-maintenance`,
      {}
    );
    return data;
  },

  async finalizeSettlement(
    reportId: number,
    payload?: FinalizeDepositSettlementPayload
  ): Promise<DepositSettlementResult> {
    const { data } = await apiClient.post<DepositSettlementResult>(
      `/landlord/inspections/${reportId}/finalize`,
      payload ?? {}
    );
    return data;
  },
};
