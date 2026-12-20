import axios from "axios";
import { apiClient } from "../client";
import type {
  D1DistrictInvoicesReport,
  D3MaintenanceAuditReport,
  D4GovernanceLedgerReport,
  DistrictInvoicesQuery,
  GovernanceLedgerQuery,
  M10LeasingFunnelReport,
  M1PlatformOverviewReport,
  M2RevenueCollectionReport,
  M3DistrictPricingReport,
  M4DistrictOccupancyReport,
  M5RatingsBenchmarkReport,
  M6MaintenanceKpisReport,
  M7MarketplaceKpisReport,
  M8GovernanceKpisReport,
  M9LandlordNetBenchmarkReport,
  MaintenanceAuditQuery,
  ReportDateRangeFilter,
} from "../../../types/dtos/ReportDtos";
import { downloadBlobAsFile } from "../../../utils/csvExport";

export type ManagerialEndpointKey =
  | "platform-overview"
  | "revenue-collection"
  | "district-pricing"
  | "district-occupancy"
  | "ratings-benchmark"
  | "maintenance-kpis"
  | "marketplace-kpis"
  | "governance-kpis"
  | "landlord-net-benchmark"
  | "leasing-funnel";

async function downloadCsvFromEndpoint(
  url: string,
  params: Record<string, unknown>,
  fallbackName: string
): Promise<void> {
  try {
    const response = await apiClient.get<Blob>(url, {
      params: { ...params, format: "csv" },
      responseType: "blob",
    });
    const disposition = response.headers["content-disposition"] as string | undefined;
    downloadBlobAsFile(response.data, fallbackName, disposition);
  } catch (err) {
    if (axios.isAxiosError(err) && err.response?.data instanceof Blob) {
      const text = await err.response.data.text();
      let parsedMsg: string;
      try {
        const json = JSON.parse(text) as {
          detail?: string;
          message?: string;
          title?: string;
          errors?: Record<string, string[]>;
        };
        const firstFieldErr = json.errors
          ? Object.values(json.errors).flat().find(Boolean)
          : undefined;
        const isGeneric =
          !json.detail ||
          json.detail.trim().toLowerCase() === "one or more validation errors occurred.";
        parsedMsg =
          (isGeneric ? firstFieldErr : undefined) ||
          json.detail ||
          json.message ||
          firstFieldErr ||
          json.title ||
          "";
      } catch {
        parsedMsg = text.trim();
      }
      if (parsedMsg) {
        throw new Error(parsedMsg, { cause: err });
      }
    }
    throw err;
  }
}

export const ReportAPIs = {
  async getM1PlatformOverview(signal?: AbortSignal): Promise<M1PlatformOverviewReport> {
    const { data } = await apiClient.get<M1PlatformOverviewReport>(
      "/admin/reports/managerial/platform-overview",
      { signal }
    );
    return data;
  },

  async getM2RevenueCollection(
    filter?: ReportDateRangeFilter,
    signal?: AbortSignal
  ): Promise<M2RevenueCollectionReport> {
    const { data } = await apiClient.get<M2RevenueCollectionReport>(
      "/admin/reports/managerial/revenue-collection",
      { params: { from: filter?.from || undefined, to: filter?.to || undefined }, signal }
    );
    return data;
  },

  async getM3DistrictPricing(signal?: AbortSignal): Promise<M3DistrictPricingReport> {
    const { data } = await apiClient.get<M3DistrictPricingReport>(
      "/admin/reports/managerial/district-pricing",
      { signal }
    );
    return data;
  },

  async getM4DistrictOccupancy(signal?: AbortSignal): Promise<M4DistrictOccupancyReport> {
    const { data } = await apiClient.get<M4DistrictOccupancyReport>(
      "/admin/reports/managerial/district-occupancy",
      { signal }
    );
    return data;
  },

  async getM5RatingsBenchmark(signal?: AbortSignal): Promise<M5RatingsBenchmarkReport> {
    const { data } = await apiClient.get<M5RatingsBenchmarkReport>(
      "/admin/reports/managerial/ratings-benchmark",
      { signal }
    );
    return data;
  },

  async getM6MaintenanceKpis(
    filter?: ReportDateRangeFilter,
    signal?: AbortSignal
  ): Promise<M6MaintenanceKpisReport> {
    const { data } = await apiClient.get<M6MaintenanceKpisReport>(
      "/admin/reports/managerial/maintenance-kpis",
      { params: { from: filter?.from || undefined, to: filter?.to || undefined }, signal }
    );
    return data;
  },

  async getM7MarketplaceKpis(
    filter?: ReportDateRangeFilter,
    signal?: AbortSignal
  ): Promise<M7MarketplaceKpisReport> {
    const { data } = await apiClient.get<M7MarketplaceKpisReport>(
      "/admin/reports/managerial/marketplace-kpis",
      { params: { from: filter?.from || undefined, to: filter?.to || undefined }, signal }
    );
    return data;
  },

  async getM8GovernanceKpis(
    filter?: ReportDateRangeFilter,
    signal?: AbortSignal
  ): Promise<M8GovernanceKpisReport> {
    const { data } = await apiClient.get<M8GovernanceKpisReport>(
      "/admin/reports/managerial/governance-kpis",
      { params: { from: filter?.from || undefined, to: filter?.to || undefined }, signal }
    );
    return data;
  },

  async getM9LandlordNetBenchmark(
    filter?: ReportDateRangeFilter,
    signal?: AbortSignal
  ): Promise<M9LandlordNetBenchmarkReport> {
    const { data } = await apiClient.get<M9LandlordNetBenchmarkReport>(
      "/admin/reports/managerial/landlord-net-benchmark",
      { params: { from: filter?.from || undefined, to: filter?.to || undefined }, signal }
    );
    return data;
  },

  async getM10LeasingFunnel(
    filter?: ReportDateRangeFilter,
    signal?: AbortSignal
  ): Promise<M10LeasingFunnelReport> {
    const { data } = await apiClient.get<M10LeasingFunnelReport>(
      "/admin/reports/managerial/leasing-funnel",
      { params: { from: filter?.from || undefined, to: filter?.to || undefined }, signal }
    );
    return data;
  },

  async exportManagerialCsv(
    endpointKey: ManagerialEndpointKey,
    filter?: ReportDateRangeFilter
  ): Promise<void> {
    await downloadCsvFromEndpoint(
      `/admin/reports/managerial/${endpointKey}`,
      { from: filter?.from || undefined, to: filter?.to || undefined },
      `${endpointKey}.csv`
    );
  },

  async getD1DistrictInvoices(
    query?: DistrictInvoicesQuery,
    signal?: AbortSignal
  ): Promise<D1DistrictInvoicesReport> {
    const { data } = await apiClient.get<D1DistrictInvoicesReport>(
      "/admin/reports/detailed/district-invoices",
      {
        params: {
          district: query?.district || undefined,
          status: query?.status || undefined,
          type: query?.type || undefined,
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

  async exportD1Csv(query?: DistrictInvoicesQuery): Promise<void> {
    await downloadCsvFromEndpoint(
      "/admin/reports/detailed/district-invoices",
      {
        district: query?.district || undefined,
        status: query?.status || undefined,
        type: query?.type || undefined,
        from: query?.from || undefined,
        to: query?.to || undefined,
        sortBy: query?.sortBy || undefined,
        sortDir: query?.sortDir || undefined,
      },
      "d1-district-invoices.csv"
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
          district: query?.district || undefined,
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
    await downloadCsvFromEndpoint(
      "/reports/detailed/maintenance-audit",
      {
        propertyId: query?.propertyId ?? undefined,
        district: query?.district || undefined,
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

  async getD4GovernanceLedger(
    query?: GovernanceLedgerQuery,
    signal?: AbortSignal
  ): Promise<D4GovernanceLedgerReport> {
    const { data } = await apiClient.get<D4GovernanceLedgerReport>(
      "/admin/reports/detailed/governance-ledger",
      {
        params: {
          recipientRole: query?.recipientRole || undefined,
          penaltyType: query?.penaltyType || undefined,
          source: query?.source || undefined,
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

  async exportD4Csv(query?: GovernanceLedgerQuery): Promise<void> {
    await downloadCsvFromEndpoint(
      "/admin/reports/detailed/governance-ledger",
      {
        recipientRole: query?.recipientRole || undefined,
        penaltyType: query?.penaltyType || undefined,
        source: query?.source || undefined,
        search: query?.search || undefined,
        from: query?.from || undefined,
        to: query?.to || undefined,
        sortBy: query?.sortBy || undefined,
        sortDir: query?.sortDir || undefined,
      },
      "d4-governance-ledger.csv"
    );
  },
};
