import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { SubBanner } from "../../../components/banner/SubBanner";
import { StatCard } from "../../../components/card/StatCard";
import { DataTable } from "../../../components/common/DataTable";
import { ErrorState } from "../../../components/common/ErrorState";
import { PageSeo } from "../../../components/common/PageSeo";
import { Layout } from "../../../components/layout/Layout";
import { LongSection } from "../../../components/section/LongSection";
import { StatCardSkeleton } from "../../../components/skeleton";
import type { SortDirection } from "../../../types/dtos/ReportDtos";
import { formatCurrency } from "../../../utils/Formatter";
import styles from "./AdminDetailedReportsPage.module.css";
import { DetailedReportCharts } from "./components/DetailedReportCharts";
import {
  d1Columns,
  d3Columns,
  d3GroupedColumns,
  d4Columns,
  d4GroupedColumns,
} from "./components/DetailedReportColumns";
import {
  type DetailedTab,
  type GroupMode,
  useDetailedReports,
} from "./hooks/useDetailedReports";

type TableViewMode = "grouped" | "itemized";

export const AdminDetailedReportsPage: React.FC = () => {
  const {
    activeTab,
    switchTab,
    districts,
    groupMode,
    setGroupMode,
    exporting,
    exportError,
    filterError,
    setPage,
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
  } = useDetailedReports();

  const [tableViewMode, setTableViewMode] = useState<TableViewMode>("grouped");
  const [groupedSortBy, setGroupedSortBy] = useState("");
  const [groupedSortDir, setGroupedSortDir] = useState<SortDirection>("desc");

  const handleTabChange = (next: DetailedTab) => {
    switchTab(next);
    setGroupedSortBy("");
    setGroupedSortDir("desc");
  };

  const handleGroupedSort = (columnKey: string) => {
    if (groupedSortBy === columnKey) {
      setGroupedSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setGroupedSortBy(columnKey);
      setGroupedSortDir("desc");
    }
  };

  const sortedD3GroupedRows = useMemo(() => {
    const rows = [...(d3Query.data?.propertyCostChart ?? [])];
    const dir = groupedSortDir === "asc" ? 1 : -1;
    rows.sort((a, b) => {
      switch (groupedSortBy) {
        case "propertyaddress":
          return a.propertyAddress.localeCompare(b.propertyAddress) * dir;
        case "requestscount":
          return (a.requestsCount - b.requestsCount) * dir;
        case "totalactualcost":
          return (a.totalActualCost - b.totalActualCost) * dir;
        case "avgactualcost": {
          const avgA = a.requestsCount > 0 ? a.totalActualCost / a.requestsCount : 0;
          const avgB = b.requestsCount > 0 ? b.totalActualCost / b.requestsCount : 0;
          return (avgA - avgB) * dir;
        }
        case "totalrecordedexpense":
          return (a.totalRecordedExpense - b.totalRecordedExpense) * dir;
        case "variance":
          return (
            (a.totalActualCost - a.totalRecordedExpense - (b.totalActualCost - b.totalRecordedExpense)) *
            dir
          );
        default:
          return (
            (Math.max(a.totalRecordedExpense, a.totalActualCost) -
              Math.max(b.totalRecordedExpense, b.totalActualCost)) *
            dir
          );
      }
    });
    return rows;
  }, [d3Query.data?.propertyCostChart, groupedSortBy, groupedSortDir]);

  const sortedD4GroupedRows = useMemo(() => {
    const rows = [...(d4Query.data?.sourceBreakdownChart ?? [])];
    const dir = groupedSortDir === "asc" ? 1 : -1;
    rows.sort((a, b) => {
      const totalA = a.directCount + a.complaintCount;
      const totalB = b.directCount + b.complaintCount;
      switch (groupedSortBy) {
        case "category":
          return a.category.localeCompare(b.category) * dir;
        case "directcount":
          return (a.directCount - b.directCount) * dir;
        case "complaintcount":
          return (a.complaintCount - b.complaintCount) * dir;
        case "totalamount":
          return (a.totalAmount - b.totalAmount) * dir;
        case "avgamount": {
          const avgA = totalA > 0 ? a.totalAmount / totalA : 0;
          const avgB = totalB > 0 ? b.totalAmount / totalB : 0;
          return (avgA - avgB) * dir;
        }
        case "totalactions":
        default:
          return (totalA - totalB) * dir;
      }
    });
    return rows;
  }, [d4Query.data?.sourceBreakdownChart, groupedSortBy, groupedSortDir]);

  const activeQuery = activeTab === "d1" ? d1Query : activeTab === "d3" ? d3Query : d4Query;
  const isGroupedToggleTab = activeTab === "d3" || activeTab === "d4";
  const showItemizedGroupControl = !isGroupedToggleTab || tableViewMode === "itemized";

  const sectionTitle =
    activeTab === "d1"
      ? "D1 · District Invoices Grouped Table"
      : activeTab === "d3"
        ? tableViewMode === "grouped"
          ? "D3 · Maintenance Cost Grouped by Property"
          : "D3 · Platform Maintenance Audit Ledger"
        : tableViewMode === "grouped"
          ? "D4 · Governance Actions Grouped by Role & Type"
          : "D4 · Governance & Penalties Ledger Table";

  return (
    <Layout
      banner={
        <SubBanner
          title="Detailed Tabular Reports Studio (D1, D3, D4)"
          subtitle="Grouped, multi-sorted, and filterable financial, maintenance, and governance audit tables with CSV export"
          actions={
            <Link to="/admin/reports/managerial" className="btn btn-outline btn-sm">
              ← Executive Dashboard (M1–M10)
            </Link>
          }
          primaryAction={{
            label:
              activeQuery.isFetching && !activeQuery.isPending ? "Refreshing..." : "Refresh Report",
            onClick: () => void activeQuery.refetch(),
          }}
        />
      }
    >
      <PageSeo
        title="Admin Detailed Reports Studio"
        description="Analyze district invoices (D1), maintenance audit (D3), and governance penalties ledger (D4) with charts and CSV exports."
      />

      {activeQuery.isError && (
        <ErrorState error={activeQuery.parsedError} onRetry={() => void activeQuery.refetch()} />
      )}
      {exportError && (
        <div className="alert alert-error" role="alert">
          {exportError}
        </div>
      )}
      {filterError && (
        <div className="alert alert-error" role="alert">
          {filterError}
        </div>
      )}

      <div className={styles.tabsBar} role="tablist" aria-label="Detailed report selector">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "d1"}
          className={`${styles.tabBtn} ${activeTab === "d1" ? styles.tabBtnActive : ""}`}
          onClick={() => handleTabChange("d1")}
        >
          D1 · District Invoices
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "d3"}
          className={`${styles.tabBtn} ${activeTab === "d3" ? styles.tabBtnActive : ""}`}
          onClick={() => handleTabChange("d3")}
        >
          D3 · Maintenance Cost & SLA Audit
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "d4"}
          className={`${styles.tabBtn} ${activeTab === "d4" ? styles.tabBtnActive : ""}`}
          onClick={() => handleTabChange("d4")}
        >
          D4 · Governance & Penalties Ledger
        </button>
      </div>

      {activeQuery.isPending ? (
        <StatCardSkeleton count={4} label="Loading detailed report summary..." />
      ) : (
        <>
          {activeTab === "d1" && (
            <div className="statsRow">
              <StatCard
                label="Invoices Count"
                value={d1Query.data?.summary.totalInvoices ?? 0}
                variant="primary"
              />
              <StatCard
                label="Total Billed"
                value={formatCurrency(d1Query.data?.summary.totalBilled ?? 0)}
              />
              <StatCard
                label="Total Paid"
                value={formatCurrency(d1Query.data?.summary.totalPaid ?? 0)}
                variant="success"
              />
              <StatCard
                label="Balance Due"
                value={formatCurrency(d1Query.data?.summary.totalBalanceDue ?? 0)}
                variant="warning"
              />
            </div>
          )}

          {activeTab === "d3" && (
            <div className="statsRow">
              <StatCard
                label="Requests"
                value={d3Query.data?.summary.totalRequests ?? 0}
                variant="primary"
              />
              <StatCard
                label="Resolved / Closed"
                value={d3Query.data?.summary.resolvedRequests ?? 0}
                variant="success"
              />
              <StatCard
                label="Avg Resolution"
                value={`${d3Query.data?.summary.avgResolutionDays ?? 0} days`}
              />
              <StatCard
                label="Recorded Landlord Expenses"
                value={formatCurrency(d3Query.data?.summary.totalRecordedExpense ?? 0)}
              />
            </div>
          )}

          {activeTab === "d4" && (
            <div className="statsRow">
              <StatCard
                label="Total Entries"
                value={d4Query.data?.summary.totalEntries ?? 0}
                variant="primary"
              />
              <StatCard
                label="Direct / Complaint"
                value={`${d4Query.data?.summary.directCount ?? 0} / ${d4Query.data?.summary.complaintLinkedCount ?? 0}`}
              />
              <StatCard
                label="Total Additions"
                value={formatCurrency(d4Query.data?.summary.totalAdditionsAmount ?? 0)}
                variant="warning"
              />
              <StatCard
                label="Bans Recorded"
                value={d4Query.data?.summary.bansCount ?? 0}
                variant="danger"
              />
            </div>
          )}
        </>
      )}

      <div className={styles.stackGap}>
        <DetailedReportCharts
          activeTab={activeTab}
          d1Data={d1Query.data}
          d1Loading={d1Query.isPending}
          d1Fetching={d1Query.isFetching}
          d3Data={d3Query.data}
          d3Loading={d3Query.isPending}
          d3Fetching={d3Query.isFetching}
          d4Data={d4Query.data}
          d4Loading={d4Query.isPending}
          d4Fetching={d4Query.isFetching}
        />

        <LongSection
          title={sectionTitle}
          headerAction={
            <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", alignItems: "center" }}>
              {isGroupedToggleTab && (
                <>
                  <button
                    type="button"
                    className={`btn btn-sm ${tableViewMode === "grouped" ? "btn-primary" : "btn-outline"}`}
                    onClick={() => setTableViewMode("grouped")}
                  >
                    Grouped Summary
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm ${tableViewMode === "itemized" ? "btn-primary" : "btn-outline"}`}
                    onClick={() => setTableViewMode("itemized")}
                  >
                    Itemized Ledger
                  </button>
                </>
              )}
              <button
                type="button"
                data-testid="export-csv-btn"
                className="btn btn-primary btn-sm"
                disabled={exporting}
                onClick={() => void handleExportCsv()}
              >
                {exporting ? "Exporting..." : "Export CSV"}
              </button>
            </div>
          }
        >
          <form onSubmit={handleApplyFilters} className={styles.toolbar}>
            {(activeTab === "d3" || activeTab === "d4") && (
              <label htmlFor="admin-report-search" className={styles.field}>
                Keyword Search
                <input
                  id="admin-report-search"
                  type="text"
                  placeholder="Name, property, description, reason..."
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                />
              </label>
            )}

            {(activeTab === "d1" || activeTab === "d3") && (
              <label htmlFor="admin-report-district" className={styles.field}>
                District
                <select
                  id="admin-report-district"
                  value={districtFilter}
                  onChange={(e) => {
                    setPage(1);
                    setDistrictFilter(e.target.value);
                  }}
                >
                  <option value="">All Districts</option>
                  {districts.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {activeTab === "d1" && (
              <>
                <label htmlFor="admin-d1-status" className={styles.field}>
                  Invoice Status
                  <select
                    id="admin-d1-status"
                    value={statusFilter}
                    onChange={(e) => {
                      setPage(1);
                      setStatusFilter(e.target.value);
                    }}
                  >
                    <option value="">All Statuses</option>
                    <option value="Unpaid">Unpaid</option>
                    <option value="Partially Paid">Partially Paid</option>
                    <option value="Paid">Paid</option>
                    <option value="Overdue">Overdue</option>
                    <option value="Cancelled">Cancelled</option>
                  </select>
                </label>
                <label htmlFor="admin-d1-type" className={styles.field}>
                  Invoice Type
                  <select
                    id="admin-d1-type"
                    value={typeFilter}
                    onChange={(e) => {
                      setPage(1);
                      setTypeFilter(e.target.value);
                    }}
                  >
                    <option value="">All Types</option>
                    <option value="Monthly Rent">Monthly Rent</option>
                    <option value="Security Deposit">Security Deposit</option>
                    <option value="Penalty Adjustment">Penalty Adjustment</option>
                    <option value="Inspection Settlement">Inspection Settlement</option>
                    <option value="Utility">Utility</option>
                  </select>
                </label>
              </>
            )}

            {activeTab === "d3" && (
              <label htmlFor="admin-d3-status" className={styles.field}>
                Status
                <select
                  id="admin-d3-status"
                  value={statusFilter}
                  onChange={(e) => {
                    setPage(1);
                    setStatusFilter(e.target.value);
                  }}
                >
                  <option value="">All Statuses</option>
                  <option value="Open">Open</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Resolved">Resolved</option>
                  <option value="Closed">Closed</option>
                </select>
              </label>
            )}

            {activeTab === "d4" && (
              <>
                <label htmlFor="admin-d4-role" className={styles.field}>
                  Recipient Role
                  <select
                    id="admin-d4-role"
                    value={recipientRoleFilter}
                    onChange={(e) => {
                      setPage(1);
                      setRecipientRoleFilter(e.target.value);
                    }}
                  >
                    <option value="">All Roles</option>
                    <option value="Tenant">Tenant</option>
                    <option value="Landlord">Landlord</option>
                  </select>
                </label>
                <label htmlFor="admin-d4-type" className={styles.field}>
                  Penalty Type
                  <select
                    id="admin-d4-type"
                    value={penaltyTypeFilter}
                    onChange={(e) => {
                      setPage(1);
                      setPenaltyTypeFilter(e.target.value);
                    }}
                  >
                    <option value="">All Types</option>
                    <option value="Addition">Addition</option>
                    <option value="Deduction">Deduction</option>
                    <option value="Ban">Ban</option>
                  </select>
                </label>
                <label htmlFor="admin-d4-source" className={styles.field}>
                  Source
                  <select
                    id="admin-d4-source"
                    value={sourceFilter}
                    onChange={(e) => {
                      setPage(1);
                      setSourceFilter(e.target.value);
                    }}
                  >
                    <option value="">All Sources</option>
                    <option value="Direct">Direct</option>
                    <option value="Complaint">Complaint</option>
                  </select>
                </label>
              </>
            )}

            <label htmlFor="admin-report-from" className={styles.field}>
              From Date
              <input
                id="admin-report-from"
                type="date"
                max={toInput || undefined}
                value={fromInput}
                onChange={(e) => setFromInput(e.target.value)}
              />
            </label>
            <label htmlFor="admin-report-to" className={styles.field}>
              To Date
              <input
                id="admin-report-to"
                type="date"
                min={fromInput || undefined}
                value={toInput}
                onChange={(e) => setToInput(e.target.value)}
              />
            </label>

            {showItemizedGroupControl && (
              <label htmlFor="admin-report-group" className={styles.field}>
                Group Rows By
                <select
                  id="admin-report-group"
                  value={groupMode}
                  onChange={(e) => setGroupMode(e.target.value as GroupMode)}
                >
                  <option value="none">No Grouping</option>
                  <option value="primary">
                    {activeTab === "d1"
                      ? "District"
                      : activeTab === "d3"
                        ? "Property Address"
                        : "Recipient Role"}
                  </option>
                  <option value="secondary">
                    {activeTab === "d1"
                      ? "Invoice Status"
                      : activeTab === "d3"
                        ? "Maintenance Status"
                        : "Penalty Type & Source"}
                  </option>
                </select>
              </label>
            )}

            <button type="submit" className="btn btn-primary">
              Apply Filters
            </button>
            <button type="button" className="btn btn-outline" onClick={handleReset}>
              Reset
            </button>
          </form>

          {activeTab === "d1" && (
            <DataTable
              rows={d1Query.data?.data.items ?? []}
              columns={d1Columns}
              rowKey={(r) => `${r.district}-${r.status}-${r.type}`}
              loading={d1Query.isPending}
              isFetching={d1Query.isFetching}
              sortBy={sortBy}
              sortDir={sortDir}
              onSort={handleSort}
              groupBy={
                groupMode === "none"
                  ? undefined
                  : groupMode === "primary"
                    ? (r) => `District: ${r.district}`
                    : (r) => `Status: ${r.status}`
              }
              pagination={
                d1Query.data
                  ? {
                      page: d1Query.data.data.page,
                      totalPages: d1Query.data.data.totalPages,
                      totalCount: d1Query.data.data.totalCount,
                      pageSize: d1Query.data.data.pageSize,
                      onPageChange: setPage,
                      onPageSizeChange: (next) => {
                        setPage(1);
                        setPageSize(next);
                      },
                    }
                  : undefined
              }
            />
          )}

          {activeTab === "d3" && tableViewMode === "grouped" && (
            <DataTable
              rows={sortedD3GroupedRows}
              columns={d3GroupedColumns}
              rowKey={(r) => r.propertyAddress}
              loading={d3Query.isPending}
              isFetching={d3Query.isFetching}
              sortBy={groupedSortBy}
              sortDir={groupedSortDir}
              onSort={handleGroupedSort}
            />
          )}

          {activeTab === "d3" && tableViewMode === "itemized" && (
            <DataTable
              rows={d3Query.data?.data.items ?? []}
              columns={d3Columns}
              rowKey={(r) => String(r.reqId)}
              loading={d3Query.isPending}
              isFetching={d3Query.isFetching}
              sortBy={sortBy}
              sortDir={sortDir}
              onSort={handleSort}
              groupBy={
                groupMode === "none"
                  ? undefined
                  : groupMode === "primary"
                    ? (r) => `Property: ${r.propertyAddress} (${r.district})`
                    : (r) => `Status: ${r.status}`
              }
              pagination={
                d3Query.data
                  ? {
                      page: d3Query.data.data.page,
                      totalPages: d3Query.data.data.totalPages,
                      totalCount: d3Query.data.data.totalCount,
                      pageSize: d3Query.data.data.pageSize,
                      onPageChange: setPage,
                      onPageSizeChange: (next) => {
                        setPage(1);
                        setPageSize(next);
                      },
                    }
                  : undefined
              }
            />
          )}

          {activeTab === "d4" && tableViewMode === "grouped" && (
            <DataTable
              rows={sortedD4GroupedRows}
              columns={d4GroupedColumns}
              rowKey={(r) => r.category}
              loading={d4Query.isPending}
              isFetching={d4Query.isFetching}
              sortBy={groupedSortBy}
              sortDir={groupedSortDir}
              onSort={handleGroupedSort}
            />
          )}

          {activeTab === "d4" && tableViewMode === "itemized" && (
            <DataTable
              rows={d4Query.data?.data.items ?? []}
              columns={d4Columns}
              rowKey={(r) => String(r.penaltyId)}
              loading={d4Query.isPending}
              isFetching={d4Query.isFetching}
              sortBy={sortBy}
              sortDir={sortDir}
              onSort={handleSort}
              groupBy={
                groupMode === "none"
                  ? undefined
                  : groupMode === "primary"
                    ? (r) => `Role: ${r.recipientRole}`
                    : (r) => `${r.penaltyType} (${r.source})`
              }
              pagination={
                d4Query.data
                  ? {
                      page: d4Query.data.data.page,
                      totalPages: d4Query.data.data.totalPages,
                      totalCount: d4Query.data.data.totalCount,
                      pageSize: d4Query.data.data.pageSize,
                      onPageChange: setPage,
                      onPageSizeChange: (next) => {
                        setPage(1);
                        setPageSize(next);
                      },
                    }
                  : undefined
              }
            />
          )}
        </LongSection>
      </div>
    </Layout>
  );
};