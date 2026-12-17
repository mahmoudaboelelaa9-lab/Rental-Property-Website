import { apiClient } from "../client";
import type {
  D2PropertyStatementReport,
  D3MaintenanceAuditReport,
  LandlordPropertyStatementQuery,
  MaintenanceAuditQuery,
} from "../../../types/dtos/ReportDtos";
import { downloadBlobAsFile } from "../../../utils/csvExport";

async function downloadCsv(
  url: string,
  params: Record<string, unknown>,
  fallbackName: string
): Promise<void> {
  const response = await apiClient.get<Blob>(url, {
    params: { ...params, format: "csv" },
    responseType: "blob",
  });
  const disposition = response.headers["content-disposition"] as string | undefined;
  downloadBlobAsFile(response.data, fallbackName, disposition);
}

export const LandlordReportAPIs = {
  async getD2PropertyStatement(
    query?: LandlordPropertyStatementQuery,
    signal?: AbortSignal
  ): Promise<D2PropertyStatementReport> {
    const { data } = await apiClient.get<D2PropertyStatementReport>(
      "/landlord/reports/detailed/property-statement",
      {
        params: {
          propertyId: query?.propertyId ?? undefined,
          from: query?.from || undefined,
          to: query?.to || undefined,
          sortBy: query?.sortBy || undefined,
          sortDir: query?.sortDir || undefined,
          pageNumber: query?.page ?? 1,
          pageSize: query?.pageSize ?? 20,
        },
        signal,
      }
    );
    return data;
  },

  async exportD2Csv(query?: LandlordPropertyStatementQuery): Promise<void> {
    await downloadCsv(
      "/landlord/reports/detailed/property-statement",
      {
        propertyId: query?.propertyId ?? undefined,
        from: query?.from || undefined,
        to: query?.to || undefined,
        sortBy: query?.sortBy || undefined,
        sortDir: query?.sortDir || undefined,
      },
      "d2-landlord-property-statement.csv"
    );
  },

  async getD3MaintenanceAudit(
    query?: MaintenanceAuditQuery,
    signal?: AbortSignal
  ): Promise<D3MaintenanceAuditReport> {
    const { data } = await apiClient.get<D3MaintenanceAuditReport>(
      "/reports/detailed/maintenance-audit",
      {
        params: {
          propertyId: query?.propertyId ?? undefined,
          status: query?.status || undefined,
          search: query?.search || undefined,
          from: query?.from || undefined,
          to: query?.to || undefined,
          sortBy: query?.sortBy || undefined,
          sortDir: query?.sortDir || undefined,
          pageNumber: query?.page ?? 1,
          pageSize: query?.pageSize ?? 20,
        },
        signal,
      }
    );
    return data;
  },

  async exportD3Csv(query?: MaintenanceAuditQuery): Promise<void> {
    await downloadCsv(
      "/reports/detailed/maintenance-audit",
      {
        propertyId: query?.propertyId ?? undefined,
        status: query?.status || undefined,
        search: query?.search || undefined,
        from: query?.from || undefined,
        to: query?.to || undefined,
        sortBy: query?.sortBy || undefined,
        sortDir: query?.sortDir || undefined,
      },
      "d3-maintenance-audit.csv"
    );
  },
};
