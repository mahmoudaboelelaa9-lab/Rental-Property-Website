import { apiClient } from "../client";
import type { PagedResponse, PaginationQuery } from "../../../types/responses/PagedResponse";
import type {
  InspectionReportDetail,
  InspectionReportListItem,
} from "../../../types/dtos/InspectionDtos";

export const TenantInspectionAPIs = {
  async getMyInspections(
    params?: PaginationQuery,
    signal?: AbortSignal
  ): Promise<PagedResponse<InspectionReportListItem>> {
    const { data } = await apiClient.get<PagedResponse<InspectionReportListItem>>(
      "/tenant/inspections",
      {
        params: {
          pageNumber: params?.page ?? 1,
          pageSize: params?.pageSize ?? 20,
        },
        signal,
      }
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
};
