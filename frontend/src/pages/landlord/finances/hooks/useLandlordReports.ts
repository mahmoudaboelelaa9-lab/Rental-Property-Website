import { useCallback, useState } from "react";
import { DEFAULT_ADMIN_PAGE_SIZE } from "../../../../constants/pagination";
import { useAuthQuery } from "../../../../hooks/useAuthQuery";
import { useToast } from "../../../../hooks/useToast";
import { queryKeys } from "../../../../hooks/queryKeys";
import { LandlordReportAPIs } from "../../../../services/apis/landlord/LandlordReportAPIs";
import type { SortDirection } from "../../../../types/dtos/ReportDtos";
import { getErrorMessage } from "../../../../utils/ErrorHandling";

export type LandlordTab = "d2" | "d3";
export type LandlordGroupMode = "none" | "property" | "secondary";

function getSortForLandlordGroup(
  tab: LandlordTab,
  mode: LandlordGroupMode
): { sortBy: string; sortDir: SortDirection } {
  if (mode === "none") {
    return { sortBy: "", sortDir: "desc" };
  }
  if (mode === "property") {
    return { sortBy: "propertyaddress", sortDir: "asc" };
  }
  if (tab === "d2") {
    return { sortBy: "", sortDir: "desc" };
  }
  return { sortBy: "status", sortDir: "asc" };
}

export function useLandlordReports() {
  const toast = useToast();
  const [activeTab, setActiveTab] = useState<LandlordTab>("d2");
  const [propertyIdFilter, setPropertyIdFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [fromInput, setFromInput] = useState("");
  const [toInput, setToInput] = useState("");
  const [appliedFrom, setAppliedFrom] = useState("");
  const [appliedTo, setAppliedTo] = useState("");
  const [groupMode, setGroupModeState] = useState<LandlordGroupMode>("property");

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_ADMIN_PAGE_SIZE);
  const initialSort = getSortForLandlordGroup("d2", "property");
  const [sortBy, setSortBy] = useState(initialSort.sortBy);
  const [sortDir, setSortDir] = useState<SortDirection>(initialSort.sortDir);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState("");
  const [filterError, setFilterError] = useState("");

  const numericPropId = propertyIdFilter ? Number(propertyIdFilter) : undefined;

  const d2Params = {
    propertyId: numericPropId,
    from: appliedFrom || undefined,
    to: appliedTo || undefined,
    sortBy: sortBy || undefined,
    sortDir,
    page,
    pageSize,
  };

  const d3Params = {
    propertyId: numericPropId,
    status: statusFilter || undefined,
    search: appliedSearch || undefined,
    from: appliedFrom || undefined,
    to: appliedTo || undefined,
    sortBy: sortBy || undefined,
    sortDir,
    page,
    pageSize,
  };

  const d2Query = useAuthQuery(
    (signal) => LandlordReportAPIs.getD2PropertyStatement(d2Params, signal),
    queryKeys.reports.landlordDetailed({ tab: "d2", ...d2Params })
  );

  const d3Query = useAuthQuery(
    (signal) => LandlordReportAPIs.getD3MaintenanceAudit(d3Params, signal),
    queryKeys.reports.landlordDetailed({ tab: "d3", ...d3Params }),
    { enabled: activeTab === "d3" }
  );

  const setGroupMode = useCallback(
    (nextMode: LandlordGroupMode) => {
      setGroupModeState(nextMode);
      setPage(1);
      const nextSort = getSortForLandlordGroup(activeTab, nextMode);
      setSortBy(nextSort.sortBy);
      setSortDir(nextSort.sortDir);
    },
    [activeTab]
  );

  const switchTab = useCallback(
    (next: LandlordTab) => {
      setActiveTab(next);
      setPage(1);
      const nextSort = getSortForLandlordGroup(next, groupMode);
      setSortBy(nextSort.sortBy);
      setSortDir(nextSort.sortDir);
      setFilterError("");
      setExportError("");
    },
    [groupMode]
  );

  const handleSort = useCallback(
    (columnKey: string) => {
      setPage(1);
      if (sortBy === columnKey) {
        setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
      } else {
        setSortBy(columnKey);
        setSortDir("desc");
      }
    },
    [sortBy]
  );

  const handleApplyFilters = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      setFilterError("");
      if (fromInput && toInput && fromInput > toInput) {
        setFilterError("From Date cannot be after To Date.");
        return;
      }
      setPage(1);
      setAppliedSearch(searchInput.trim());
      setAppliedFrom(fromInput);
      setAppliedTo(toInput);
    },
    [fromInput, toInput, searchInput]
  );

  const handleReset = useCallback(() => {
    setPropertyIdFilter("");
    setStatusFilter("");
    setSearchInput("");
    setAppliedSearch("");
    setFromInput("");
    setToInput("");
    setAppliedFrom("");
    setAppliedTo("");
    setFilterError("");
    setPage(1);
    const nextSort = getSortForLandlordGroup(activeTab, groupMode);
    setSortBy(nextSort.sortBy);
    setSortDir(nextSort.sortDir);
  }, [activeTab, groupMode]);

  const handleExportCsv = useCallback(async () => {
    setExportError("");
    setExporting(true);
    try {
      if (activeTab === "d2") {
        await LandlordReportAPIs.exportD2Csv({
          propertyId: numericPropId,
          from: appliedFrom || undefined,
          to: appliedTo || undefined,
          sortBy: sortBy || undefined,
          sortDir,
        });
      } else {
        await LandlordReportAPIs.exportD3Csv({
          propertyId: numericPropId,
          status: statusFilter || undefined,
          search: appliedSearch || undefined,
          from: appliedFrom || undefined,
          to: appliedTo || undefined,
          sortBy: sortBy || undefined,
          sortDir,
        });
      }
      toast.success(`Exported ${activeTab.toUpperCase()} CSV report.`);
    } catch (err) {
      setExportError(getErrorMessage(err, "Failed to export report CSV."));
    } finally {
      setExporting(false);
    }
  }, [
    activeTab,
    numericPropId,
    appliedFrom,
    appliedTo,
    sortBy,
    sortDir,
    statusFilter,
    appliedSearch,
    toast,
  ]);

  return {
    activeTab,
    switchTab,
    propertyIdFilter,
    setPropertyIdFilter,
    statusFilter,
    setStatusFilter,
    searchInput,
    setSearchInput,
    fromInput,
    setFromInput,
    toInput,
    setToInput,
    groupMode,
    setGroupMode,
    setPage,
    setPageSize,
    sortBy,
    sortDir,
    exporting,
    exportError,
    filterError,
    handleSort,
    handleApplyFilters,
    handleReset,
    handleExportCsv,
    d2Query,
    d3Query,
  };
}