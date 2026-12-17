import React, { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { SubBanner } from "../../../components/banner/SubBanner";
import { ChartCard } from "../../../components/card/ChartCard";
import { StatCard } from "../../../components/card/StatCard";
import { DataTable, type DataTableColumn } from "../../../components/common/DataTable";
import { PageSeo } from "../../../components/common/PageSeo";
import { Layout } from "../../../components/layout/Layout";
import { LongSection } from "../../../components/section/LongSection";
import { StatusBadge } from "../../../components/StatusBadge";
import { useAuthQuery } from "../../../hooks/useAuthQuery";
import { LandlordReportAPIs } from "../../../services/apis/landlord/LandlordReportAPIs";
import type {
  D2PropertyStatementRow,
  D3MaintenanceAuditRow,
  SortDirection,
} from "../../../types/dtos/ReportDtos";
import { getErrorMessage } from "../../../utils/ErrorHandling";
import { formatCurrency, formatDate, truncateText } from "../../../utils/Formatter";
import styles from "./LandlordReportsPage.module.css";

type LandlordTab = "d2" | "d3";
type GroupMode = "none" | "property" | "secondary";

function formatMoneyTooltip(value: unknown): string {
  const num = typeof value === "number" ? value : Number(value ?? 0);
  if (!Number.isFinite(num)) return String(value ?? "");
  return formatCurrency(num);
}

export const LandlordReportsPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<LandlordTab>("d2");
  const [propertyIdFilter, setPropertyIdFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [fromInput, setFromInput] = useState("");
  const [toInput, setToInput] = useState("");
  const [appliedFrom, setAppliedFrom] = useState("");
  const [appliedTo, setAppliedTo] = useState("");
  const [groupMode, setGroupMode] = useState<GroupMode>("property");

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [sortBy, setSortBy] = useState("");
  const [sortDir, setSortDir] = useState<SortDirection>("desc");
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState("");
  const [filterError, setFilterError] = useState("");

  const numericPropId = propertyIdFilter ? Number(propertyIdFilter) : undefined;

  const d2Query = useAuthQuery(
    (signal) =>
      LandlordReportAPIs.getD2PropertyStatement(
        {
          propertyId: numericPropId,
          from: appliedFrom || undefined,
          to: appliedTo || undefined,
          sortBy: sortBy || undefined,
          sortDir,
          page,
          pageSize,
        },
        signal
      ),
    [numericPropId, appliedFrom, appliedTo, sortBy, sortDir, page, pageSize]
  );

  const d3Query = useAuthQuery(
    (signal) =>
      LandlordReportAPIs.getD3MaintenanceAudit(
        {
          propertyId: numericPropId,
          status: statusFilter || undefined,
          search: appliedSearch || undefined,
          from: appliedFrom || undefined,
          to: appliedTo || undefined,
          sortBy: sortBy || undefined,
          sortDir,
          page,
          pageSize,
        },
        signal
      ),
    [activeTab, numericPropId, statusFilter, appliedSearch, appliedFrom, appliedTo, sortBy, sortDir, page, pageSize],
    { enabled: activeTab === "d3" }
  );

  const switchTab = (next: LandlordTab) => {
    setActiveTab(next);
    setPage(1);
    setSortBy("");
    setSortDir("desc");
    setExportError("");
  };

  const handleSort = (columnKey: string) => {
    setPage(1);
    if (sortBy === columnKey) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(columnKey);
      setSortDir("desc");
    }
  };

  const handleApplyFilters = (e: React.FormEvent) => {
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
  };

  const handleReset = () => {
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
  };

  const handleExportCsv = async () => {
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
    } catch (err) {
      setExportError(getErrorMessage(err, "Failed to export report CSV."));
    } finally {
      setExporting(false);
    }
  };

  const d2Columns: DataTableColumn<D2PropertyStatementRow>[] = [
    {
      key: "property",
      header: "Property",
      sortKey: "propertyaddress",
      render: (r) => (
        <div>
          <strong>{r.propertyAddress}</strong>
          <div className="field-hint">{r.district}</div>
        </div>
      ),
    },
    { key: "ym", header: "Year-Month", sortKey: "yearmonth", render: (r) => r.yearMonth },
    { key: "rent", header: "Rent Collected", sortKey: "rentcollected", align: "right", render: (r) => formatCurrency(r.rentCollected) },
    { key: "maint", header: "Maintenance", align: "right", render: (r) => formatCurrency(r.maintenanceExpenses) },
    { key: "orders", header: "Service Orders", align: "right", render: (r) => formatCurrency(r.serviceOrderExpenses) },
    { key: "pen", header: "Penalties / Other", align: "right", render: (r) => formatCurrency(r.penaltyExpenses + r.otherExpenses) },
    { key: "totExp", header: "Total Expenses", sortKey: "totalexpenses", align: "right", render: (r) => formatCurrency(r.totalExpenses) },
    {
      key: "net",
      header: "Net Cash Flow",
      sortKey: "netcashflow",
      align: "right",
      render: (r) => <strong>{formatCurrency(r.netCashFlow)}</strong>,
    },
  ];

  const d3Columns: DataTableColumn<D3MaintenanceAuditRow>[] = [
    {
      key: "property",
      header: "Property",
      sortKey: "propertyaddress",
      render: (r) => (
        <div>
          <strong>{r.propertyAddress}</strong>
          <div className="field-hint">{r.district}</div>
        </div>
      ),
    },
    { key: "tenant", header: "Tenant", render: (r) => r.tenantName },
    { key: "desc", header: "Issue", render: (r) => truncateText(r.description, 55) },
    { key: "status", header: "Status", sortKey: "status", render: (r) => <StatusBadge status={r.status} /> },
    {
      key: "dates",
      header: "Requested / SLA",
      sortKey: "resolutiondays",
      render: (r) => (
        <div>
          <div>{formatDate(r.requestDate)}</div>
          <div className="field-hint">
            {r.resolutionDays != null ? `${r.resolutionDays} day(s)` : "Open"}
          </div>
        </div>
      ),
    },
    { key: "method", header: "Method", render: (r) => r.resolutionMethod || "—" },
    {
      key: "actual",
      header: "Actual Cost",
      sortKey: "actualcost",
      align: "right",
      render: (r) => (r.actualCost != null ? formatCurrency(r.actualCost) : "—"),
    },
    {
      key: "exp",
      header: "Recorded Expense",
      sortKey: "recordedexpense",
      align: "right",
      render: (r) => <strong>{formatCurrency(r.recordedExpense)}</strong>,
    },
  ];

  const portfolio = d2Query.data?.portfolioSummary;
  const propertyOptions = d2Query.data?.properties ?? [];
  const activeError =
    (activeTab === "d2" ? d2Query.error : d3Query.error) || exportError || filterError;
  const activeRefetch = activeTab === "d2" ? d2Query.refetch : d3Query.refetch;

  return (
    <Layout
      banner={
        <SubBanner
          title="Landlord Financial & Audit Reports (D2, D3)"
          subtitle="Property-level cash-flow statements, Landlord-only expense analytics, and maintenance cost audits with CSV export"
          primaryAction={{ label: "Refresh", onClick: () => void activeRefetch() }}
        />
      }
    >
      <PageSeo
        title="Landlord Financial Reports"
        description="View monthly property cash-flow statements and maintenance cost audits for your portfolio."
      />

      {activeError && <div className="alert alert-error">{activeError}</div>}

      <div className="statsRow">
        <StatCard
          label="Rent Collected (SP)"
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
          label="Net Portfolio Income"
          value={portfolio ? formatCurrency(portfolio.netIncome) : "—"}
          variant="primary"
        />
      </div>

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
        {activeTab === "d2" && (
          <ChartCard
            title="Monthly Rent vs. Landlord Expenses & Net Cash Flow (D2)"
            subtitle="Strictly scoped to properties you own (powered by sp_Landlord_GetFinancialSummary + Landlord Expenses)"
            loading={d2Query.loading}
            isEmpty={!d2Query.data || d2Query.data.monthlyChartSeries.length === 0}
          >
            {d2Query.data && (
              <ResponsiveContainer width="100%" height={280}>
                <ComposedChart data={d2Query.data.monthlyChartSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                  <XAxis dataKey="yearMonth" />
                  <YAxis />
                  <Tooltip formatter={(val) => formatMoneyTooltip(val)} />
                  <Legend />
                  <Bar dataKey="rentCollected" name="Rent Collected" fill="#10b981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="totalExpenses" name="Expenses" fill="#ef4444" radius={[4, 4, 0, 0]} />
                  <Line type="monotone" dataKey="netCashFlow" name="Net Cash Flow" stroke="#2563eb" strokeWidth={2.5} />
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </ChartCard>
        )}

        {activeTab === "d3" && (
          <ChartCard
            title="Maintenance Repair Cost by Property (D3)"
            subtitle="Actual repair cost vs. recorded Landlord maintenance/order expenses"
            loading={d3Query.loading}
            isEmpty={!d3Query.data || d3Query.data.propertyCostChart.length === 0}
          >
            {d3Query.data && (
              <ResponsiveContainer width="100%" height={270}>
                <BarChart data={d3Query.data.propertyCostChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                  <XAxis dataKey="propertyAddress" />
                  <YAxis />
                  <Tooltip formatter={(val) => formatMoneyTooltip(val)} />
                  <Legend />
                  <Bar dataKey="totalActualCost" name="Actual Cost" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="totalRecordedExpense" name="Recorded Expense" fill="#ef4444" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </ChartCard>
        )}

        <LongSection
          title={
            activeTab === "d2"
              ? "D2 · Property Monthly Cash-Flow Statement"
              : "D3 · Scoped Maintenance Cost Audit"
          }
          headerAction={
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={exporting}
              onClick={() => void handleExportCsv()}
            >
              {exporting ? "Exporting..." : "Export CSV"}
            </button>
          }
        >
          <form onSubmit={handleApplyFilters} className={styles.toolbar}>
            <label className={styles.field}>
              Property
              <select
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
                <label className={styles.field}>
                  Search
                  <input
                    type="text"
                    placeholder="Issue, tenant, resolution method..."
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                  />
                </label>
                <label className={styles.field}>
                  Status
                  <select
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

            <label className={styles.field}>
              From Date
              <input
                type="date"
                value={fromInput}
                onChange={(e) => setFromInput(e.target.value)}
              />
            </label>
            <label className={styles.field}>
              To Date
              <input
                type="date"
                value={toInput}
                onChange={(e) => setToInput(e.target.value)}
              />
            </label>

            <label className={styles.field}>
              Group Rows By
              <select
                value={groupMode}
                onChange={(e) => setGroupMode(e.target.value as GroupMode)}
              >
                <option value="none">No Grouping</option>
                <option value="property">Property Address</option>
                <option value="secondary">
                  {activeTab === "d2" ? "Year-Month" : "Maintenance Status"}
                </option>
              </select>
            </label>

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
              loading={d2Query.loading}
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

          {activeTab === "d3" && (
            <DataTable
              rows={d3Query.data?.data.items ?? []}
              columns={d3Columns}
              rowKey={(r) => String(r.reqId)}
              loading={d3Query.loading}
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
