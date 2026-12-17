import { useQuery } from "@tanstack/react-query";
import { useCallback, useState } from "react";
import { DEFAULT_ADMIN_PAGE_SIZE } from "../../../../constants/pagination";
import { useAuthQuery } from "../../../../hooks/useAuthQuery";
import { useToast } from "../../../../hooks/useToast";
import { queryKeys } from "../../../../hooks/queryKeys";
import { ReportAPIs } from "../../../../services/apis/admin/ReportAPIs";
import { PropertyAPIs } from "../../../../services/apis/shared/PropertyAPIs";
import type { SortDirection } from "../../../../types/dtos/ReportDtos";
import { getErrorMessage } from "../../../../utils/ErrorHandling";

export type DetailedTab = "d1" | "d3" | "d4";
export type GroupMode = "none" | "primary" | "secondary";

function getSortForGroup(
  tab: DetailedTab,
  mode: GroupMode
): { sortBy: string; sortDir: SortDirection } {
  if (mode === "none") {
    return { sortBy: "", sortDir: "desc" };
  }
  if (tab === "d1") {
    return mode === "primary"
      ? { sortBy: "district", sortDir: "asc" }
      : { sortBy: "status", sortDir: "asc" };
  }
  if (tab === "d3") {
    return mode === "primary"
      ? { sortBy: "propertyaddress", sortDir: "asc" }
      : { sortBy: "status", sortDir: "asc" };
  }
  return mode === "primary"
    ? { sortBy: "recipientrole", sortDir: "asc" }
    : { sortBy: "penaltytype", sortDir: "asc" };
}

export function useDetailedReports() {
  const toast = useToast();
  const [activeTab, setActiveTab] = useState<DetailedTab>("d1");
  const [groupMode, setGroupModeState] = useState<GroupMode>("primary");
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState("");
  const [filterError, setFilterError] = useState("");

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_ADMIN_PAGE_SIZE);
  const initialSort = getSortForGroup("d1", "primary");
  const [sortBy, setSortBy] = useState(initialSort.sortBy);
  const [sortDir, setSortDir] = useState<SortDirection>(initialSort.sortDir);

  const [districtFilter, setDistrictFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [recipientRoleFilter, setRecipientRoleFilter] = useState("");
  const [penaltyTypeFilter, setPenaltyTypeFilter] = useState("");
  const [sourceFilter, setSourceFilter] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [fromInput, setFromInput] = useState("");
  const [toInput, setToInput] = useState("");
  const [appliedFrom, setAppliedFrom] = useState("");
  const [appliedTo, setAppliedTo] = useState("");

  const districtsQuery = useQuery({
    queryKey: queryKeys.properties.districts(),
    queryFn: ({ signal }) => PropertyAPIs.getDistricts(signal),
  });
  const districts = districtsQuery.data ?? [];

  const setGroupMode = useCallback(
    (nextMode: GroupMode) => {
      setGroupModeState(nextMode);
      setPage(1);
      const nextSort = getSortForGroup(activeTab, nextMode);
      setSortBy(nextSort.sortBy);
      setSortDir(nextSort.sortDir);
    },
    [activeTab]
  );

  const switchTab = useCallback(
    (next: DetailedTab) => {
      setActiveTab(next);
      setPage(1);
      const nextSort = getSortForGroup(next, groupMode);
      setSortBy(nextSort.sortBy);
      setSortDir(nextSort.sortDir);
      setStatusFilter("");
      setTypeFilter("");
      setRecipientRoleFilter("");
      setPenaltyTypeFilter("");
      setSourceFilter("");
      setSearchInput("");
      setAppliedSearch("");
      setFilterError("");
      setExportError("");
    },
    [groupMode]
  );

  const d1Params = {
    district: districtFilter || undefined,
    status: statusFilter || undefined,
    type: typeFilter || undefined,
    from: appliedFrom || undefined,
    to: appliedTo || undefined,
    sortBy: sortBy || undefined,
    sortDir,
    page,
    pageSize,
  };

  const d3Params = {
    district: districtFilter || undefined,
    status: statusFilter || undefined,
    search: appliedSearch || undefined,
    from: appliedFrom || undefined,
    to: appliedTo || undefined,
    sortBy: sortBy || undefined,
    sortDir,
    page,
    pageSize,
  };

  const d4Params = {
    recipientRole: recipientRoleFilter || undefined,
    penaltyType: penaltyTypeFilter || undefined,
    source: sourceFilter || undefined,
    search: appliedSearch || undefined,
    from: appliedFrom || undefined,
    to: appliedTo || undefined,
    sortBy: sortBy || undefined,
    sortDir,
    page,
    pageSize,
  };

  const d1Query = useAuthQuery(
    (signal) => ReportAPIs.getD1DistrictInvoices(d1Params, signal),
    queryKeys.reports.adminDetailed({ tab: "d1", ...d1Params }),
    { enabled: activeTab === "d1" }
  );

  const d3Query = useAuthQuery(
    (signal) => ReportAPIs.getD3MaintenanceAudit(d3Params, signal),
    queryKeys.reports.adminDetailed({ tab: "d3", ...d3Params }),
    { enabled: activeTab === "d3" }
  );

  const d4Query = useAuthQuery(
    (signal) => ReportAPIs.getD4GovernanceLedger(d4Params, signal),
    queryKeys.reports.adminDetailed({ tab: "d4", ...d4Params }),
    { enabled: activeTab === "d4" }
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
    setDistrictFilter("");
    setStatusFilter("");
    setTypeFilter("");
    setRecipientRoleFilter("");
    setPenaltyTypeFilter("");
    setSourceFilter("");
    setSearchInput("");
    setAppliedSearch("");
    setFromInput("");
    setToInput("");
    setAppliedFrom("");
    setAppliedTo("");
    setFilterError("");
    setPage(1);
    const nextSort = getSortForGroup(activeTab, groupMode);
    setSortBy(nextSort.sortBy);
    setSortDir(nextSort.sortDir);
  }, [activeTab, groupMode]);

  const handleExportCsv = useCallback(async () => {
    setExportError("");
    setExporting(true);
    try {
      if (activeTab === "d1") {
        await ReportAPIs.exportD1Csv({
          district: districtFilter || undefined,
          status: statusFilter || undefined,
          type: typeFilter || undefined,
          from: appliedFrom || undefined,
          to: appliedTo || undefined,
          sortBy: sortBy || undefined,
          sortDir,
        });
      } else if (activeTab === "d3") {
        await ReportAPIs.exportD3Csv({
          district: districtFilter || undefined,
          status: statusFilter || undefined,
          search: appliedSearch || undefined,
          from: appliedFrom || undefined,
          to: appliedTo || undefined,
          sortBy: sortBy || undefined,
          sortDir,
        });
      } else {
        await ReportAPIs.exportD4Csv({
          recipientRole: recipientRoleFilter || undefined,
          penaltyType: penaltyTypeFilter || undefined,
          source: sourceFilter || undefined,
          search: appliedSearch || undefined,
          from: appliedFrom || undefined,
          to: appliedTo || undefined,
          sortBy: sortBy || undefined,
          sortDir,
        });
      }
      toast.success(`Exported ${activeTab.toUpperCase()} CSV report.`);
    } catch (err) {
      setExportError(getErrorMessage(err, "Failed to export CSV."));
    } finally {
      setExporting(false);
    }
  }, [
    activeTab,
    districtFilter,
    statusFilter,
    typeFilter,
    appliedFrom,
    appliedTo,
    sortBy,
    sortDir,
    appliedSearch,
    recipientRoleFilter,
    penaltyTypeFilter,
    sourceFilter,
    toast,
  ]);

  return {
    activeTab,
    switchTab,
    districts,
    groupMode,
    setGroupMode,
    exporting,
    exportError,
    filterError,
    page,
    setPage,
    pageSize,
    setPageSize,
    sortBy,
    sortDir,
    handleSort,
    districtFilter,
    setDistrictFilter,
    statusFilter,
    setStatusFilter,
    typeFilter,
    setTypeFilter,
    recipientRoleFilter,
    setRecipientRoleFilter,
    penaltyTypeFilter,
    setPenaltyTypeFilter,
    sourceFilter,
    setSourceFilter,
    searchInput,
    setSearchInput,
    fromInput,
    setFromInput,
    toInput,
    setToInput,
    handleApplyFilters,
    handleReset,
    handleExportCsv,
    d1Query,
    d3Query,
    d4Query,
  };
}