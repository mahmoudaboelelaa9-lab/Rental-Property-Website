import React, { useMemo, useState } from "react";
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
import { d3GroupedColumns } from "../../admin/reports/components/DetailedReportColumns";
import styles from "./LandlordReportsPage.module.css";
import { LandlordReportCharts } from "./components/LandlordReportCharts";
import { d2Columns, landlordD3Columns } from "./components/LandlordReportColumns";
import { type LandlordGroupMode, useLandlordReports } from "./hooks/useLandlordReports";

type TableViewMode = "grouped" | "itemized";

export const LandlordReportsPage: React.FC = () => {
  const {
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
  } = useLandlordReports();

  const [d3ViewMode, setD3ViewMode] = useState<TableViewMode>("grouped");
  const [groupedSortBy, setGroupedSortBy] = useState("");
  const [groupedSortDir, setGroupedSortDir] = useState<SortDirection>("desc");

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

  const portfolio = d2Query.data?.portfolioSummary;
  const propertyOptions = d2Query.data?.properties ?? [];
  const activeQuery = activeTab === "d2" ? d2Query : d3Query;
  const isSingleProperty = Boolean(propertyIdFilter);
  const showItemizedGroupControl = activeTab === "d2" || d3ViewMode === "itemized";

  return (
    <Layout
      banner={
        <SubBanner
          title="Landlord Financial & Audit Reports (D2, D3)"
          subtitle="Property-level cash-flow statements, Landlord-only expense analytics, and maintenance cost audits with CSV export"
          primaryAction={{
            label: activeQuery.isFetching && !activeQuery.isPending ? "Refreshing..." : "Refresh",
            onClick: () => void activeQuery.refetch(),
          }}
        />
      }
    >
      <PageSeo
        title="Landlord Financial Reports"
        description="View monthly property cash-flow statements and maintenance cost audits for your portfolio."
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

      {d2Query.isPending ? (
        <StatCardSkeleton count={4} label="Loading portfolio financial summary..." />
      ) : (
        <div className="statsRow">
          <StatCard
            label="Rent Collected"
            value={portfolio ? formatCurrency(portfolio.totalRentCollected) : "—"}
            variant="success"
          />
          <StatCard
            label="Overdue Tenant Balance"
            value={portfolio ? formatCurrency(portfolio.totalOverdueBalance) : "—"}
            variant="warning"
          />
          <StatCard
            label="Total Landlord Expenses"
            value={portfolio ? formatCurrency(portfolio.totalExpenses) : "—"}
            variant="danger"
          />
          <StatCard
            label={isSingleProperty ? "Net Property Income" : "Net Portfolio Income"}
            value={portfolio ? formatCurrency(portfolio.netIncome) : "—"}
            variant="primary"
          />
        </div>
      )}

      <div className={styles.tabsBar} role="tablist" aria-label="Landlord report tabs">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "d2"}
          className={`${styles.tabBtn} ${activeTab === "d2" ? styles.tabBtnActive : ""}`}
          onClick={() => switchTab("d2")}
        >
          D2 · Property Statement
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "d3"}
          className={`${styles.tabBtn} ${activeTab === "d3" ? styles.tabBtnActive : ""}`}
          onClick={() => switchTab("d3")}
        >
          D3 · Maintenance Cost Audit
        </button>
      </div>

      <div className={styles.stackGap}>
        <LandlordReportCharts
          activeTab={activeTab}
          d2Data={d2Query.data}
          d2Loading={d2Query.isPending}
          d2Fetching={d2Query.isFetching}
          d3Data={d3Query.data}
          d3Loading={d3Query.isPending}
          d3Fetching={d3Query.isFetching}
        />

        <LongSection
          title={
            activeTab === "d2"
              ? "D2 · Property Monthly Cash-Flow Statement"
              : d3ViewMode === "grouped"
                ? "D3 · Maintenance Cost Grouped by Property"
                : "D3 · Scoped Maintenance Cost Ledger"
          }
          headerAction={
            <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", alignItems: "center" }}>
              {activeTab === "d3" && (
                <>
                  <button
                    type="button"
                    className={`btn btn-sm ${d3ViewMode === "grouped" ? "btn-primary" : "btn-outline"}`}
                    onClick={() => setD3ViewMode("grouped")}
                  >
                    Grouped Summary
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm ${d3ViewMode === "itemized" ? "btn-primary" : "btn-outline"}`}
                    onClick={() => setD3ViewMode("itemized")}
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
            <label htmlFor="landlord-report-property" className={styles.field}>
              Property
              <select
                id="landlord-report-property"
                value={propertyIdFilter}
                onChange={(e) => {
                  setPage(1);
                  setPropertyIdFilter(e.target.value);
                }}
              >
                <option value="">All My Properties ({propertyOptions.length})</option>
                {propertyOptions.map((p) => (
                  <option key={p.propertyId} value={p.propertyId}>
                    {p.address} ({p.district})
                  </option>
                ))}
              </select>
            </label>

            {activeTab === "d3" && (
              <>
                <label htmlFor="landlord-report-search" className={styles.field}>
                  Search
                  <input
                    id="landlord-report-search"
                    type="text"
                    placeholder="Issue, tenant, resolution method..."
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                  />
                </label>
                <label htmlFor="landlord-report-status" className={styles.field}>
                  Status
                  <select
                    id="landlord-report-status"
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
              </>
            )}

            <label htmlFor="landlord-report-from" className={styles.field}>
              From Date
              <input
                id="landlord-report-from"
                type="date"
                max={toInput || undefined}
                value={fromInput}
                onChange={(e) => setFromInput(e.target.value)}
              />
            </label>
            <label htmlFor="landlord-report-to" className={styles.field}>
              To Date
              <input
                id="landlord-report-to"
                type="date"
                min={fromInput || undefined}
                value={toInput}
                onChange={(e) => setToInput(e.target.value)}
              />
            </label>

            {showItemizedGroupControl && (
              <label htmlFor="landlord-report-group" className={styles.field}>
                Group Rows By
                <select
                  id="landlord-report-group"
                  value={groupMode}
                  onChange={(e) => setGroupMode(e.target.value as LandlordGroupMode)}
                >
                  <option value="none">No Grouping</option>
                  <option value="property">Property Address</option>
                  <option value="secondary">
                    {activeTab === "d2" ? "Year-Month" : "Maintenance Status"}
                  </option>
                </select>
              </label>
            )}

            <button type="submit" className="btn btn-primary">
              Apply
            </button>
            <button type="button" className="btn btn-outline" onClick={handleReset}>
              Reset
            </button>
          </form>

          {activeTab === "d2" && (
            <DataTable
              rows={d2Query.data?.data.items ?? []}
              columns={d2Columns}
              rowKey={(r) => `${r.propertyId}-${r.yearMonth}`}
              loading={d2Query.isPending}
              isFetching={d2Query.isFetching}
              sortBy={sortBy}
              sortDir={sortDir}
              onSort={handleSort}
              groupBy={
                groupMode === "none"
                  ? undefined
                  : groupMode === "property"
                    ? (r) => `Property: ${r.propertyAddress} (${r.district})`
                    : (r) => `Period: ${r.yearMonth}`
              }
              pagination={
                d2Query.data
                  ? {
                      page: d2Query.data.data.page,
                      totalPages: d2Query.data.data.totalPages,
                      totalCount: d2Query.data.data.totalCount,
                      pageSize: d2Query.data.data.pageSize,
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

          {activeTab === "d3" && d3ViewMode === "grouped" && (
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

          {activeTab === "d3" && d3ViewMode === "itemized" && (
            <DataTable
              rows={d3Query.data?.data.items ?? []}
              columns={landlordD3Columns}
              rowKey={(r) => String(r.reqId)}
              loading={d3Query.isPending}
              isFetching={d3Query.isFetching}
              sortBy={sortBy}
              sortDir={sortDir}
              onSort={handleSort}
              groupBy={
                groupMode === "none"
                  ? undefined
                  : groupMode === "property"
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
        </LongSection>
      </div>
    </Layout>
  );
};