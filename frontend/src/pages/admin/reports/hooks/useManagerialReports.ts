import { useCallback, useState } from "react";
import { useAuthQuery } from "../../../../hooks/useAuthQuery";
import { useToast } from "../../../../hooks/useToast";
import { queryKeys } from "../../../../hooks/queryKeys";
import { ReportAPIs, type ManagerialEndpointKey } from "../../../../services/apis/admin/ReportAPIs";
import { getErrorMessage } from "../../../../utils/ErrorHandling";
import { getLocalTodayStr } from "../../../../utils/validation";

export type SectionScope = "all" | "partA" | "partB";

export function useManagerialReports() {
  const toast = useToast();
  const [fromInput, setFromInput] = useState("");
  const [toInput, setToInput] = useState("");
  const [appliedRange, setAppliedRange] = useState<{ from?: string; to?: string }>({});
  const [section, setSection] = useState<SectionScope>("all");
  const [exportingKey, setExportingKey] = useState<ManagerialEndpointKey | null>(null);
  const [exportError, setExportError] = useState("");
  const [filterError, setFilterError] = useState("");

  const query = useAuthQuery(async (signal) => {
    const [m1, m2, m3, m4, m5, m6, m7, m8, m9, m10] = await Promise.all([
      ReportAPIs.getM1PlatformOverview(signal),
      ReportAPIs.getM2RevenueCollection(appliedRange, signal),
      ReportAPIs.getM3DistrictPricing(signal),
      ReportAPIs.getM4DistrictOccupancy(signal),
      ReportAPIs.getM5RatingsBenchmark(signal),
      ReportAPIs.getM6MaintenanceKpis(appliedRange, signal),
      ReportAPIs.getM7MarketplaceKpis(appliedRange, signal),
      ReportAPIs.getM8GovernanceKpis(appliedRange, signal),
      ReportAPIs.getM9LandlordNetBenchmark(appliedRange, signal),
      ReportAPIs.getM10LeasingFunnel(appliedRange, signal),
    ]);
    return { m1, m2, m3, m4, m5, m6, m7, m8, m9, m10 };
  }, queryKeys.reports.managerial(appliedRange));

  const applyFilter = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      setFilterError("");
      if (fromInput && toInput && fromInput > toInput) {
        setFilterError("From Date cannot be after To Date.");
        return;
      }
      setAppliedRange({
        from: fromInput || undefined,
        to: toInput || undefined,
      });
    },
    [fromInput, toInput]
  );

  const applyPreset = useCallback((preset: "all" | "month" | "90d" | "year") => {
    setFilterError("");
    const today = getLocalTodayStr();
    if (preset === "all") {
      setFromInput("");
      setToInput("");
      setAppliedRange({});
      return;
    }
    if (preset === "month") {
      const start = `${today.slice(0, 7)}-01`;
      setFromInput(start);
      setToInput(today);
      setAppliedRange({ from: start, to: today });
      return;
    }
    if (preset === "year") {
      const start = `${today.slice(0, 4)}-01-01`;
      setFromInput(start);
      setToInput(today);
      setAppliedRange({ from: start, to: today });
      return;
    }
    const past = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
    const yyyy = past.getFullYear();
    const mm = String(past.getMonth() + 1).padStart(2, "0");
    const dd = String(past.getDate()).padStart(2, "0");
    const start = `${yyyy}-${mm}-${dd}`;
    setFromInput(start);
    setToInput(today);
    setAppliedRange({ from: start, to: today });
  }, []);

  const handleExport = useCallback(
    async (key: ManagerialEndpointKey) => {
      setExportError("");
      setExportingKey(key);
      try {
        await ReportAPIs.exportManagerialCsv(key, appliedRange);
        toast.success(`Exported ${key} CSV report.`);
      } catch (err) {
        setExportError(getErrorMessage(err, "Failed to export report CSV."));
      } finally {
        setExportingKey(null);
      }
    },
    [appliedRange, toast]
  );

  return {
    ...query,
    fromInput,
    setFromInput,
    toInput,
    setToInput,
    section,
    setSection,
    exportingKey,
    exportError,
    filterError,
    applyFilter,
    applyPreset,
    handleExport,
  };
}
