import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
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
import { ReportAPIs } from "../../../services/apis/admin/ReportAPIs";
import { PropertyAPIs } from "../../../services/apis/shared/PropertyAPIs";
import type {
  D1DistrictInvoiceRow,
  D3MaintenanceAuditRow,
  D4GovernanceLedgerRow,
  SortDirection,
} from "../../../types/dtos/ReportDtos";
import { getErrorMessage } from "../../../utils/ErrorHandling";
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  truncateText,
} from "../../../utils/Formatter";
import styles from "./AdminDetailedReportsPage.module.css";

type DetailedTab = "d1" | "d3" | "d4";
type GroupMode = "none" | "primary" | "secondary";

function formatChartValue(value: unknown, isCurrency = false): string {
  const num = typeof value === "number" ? value : Number(value ?? 0);
  if (!Number.isFinite(num)) return String(value ?? "");
  return isCurrency ? formatCurrency(num) : num.toLocaleString();
}

export const AdminDetailedReportsPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<DetailedTab>("d1");
  const [districts, setDistricts] = useState<string[]>([]);
  const [groupMode, setGroupMode] = useState<GroupMode>("primary");
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState("");
  const [filterError, setFilterError] = useState("");

  // Shared pagination & sorting
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [sortBy, setSortBy] = useState("");
  const [sortDir, setSortDir] = useState<SortDirection>("desc");

  // Filters across tabs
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

  useEffect(() => {
    const controller = new AbortController();
    PropertyAPIs.getDistricts(controller.signal).then(setDistricts).catch(() => {});
    return () => controller.abort();
  }, []);

  const switchTab = (next: DetailedTab) => {
    setActiveTab(next);
    setPage(1);
    setSortBy("");
    setSortDir("desc");
    setStatusFilter("");
    setTypeFilter("");
    setRecipientRoleFilter("");
    setPenaltyTypeFilter("");
    setSourceFilter("");
    setSearchInput("");
    setAppliedSearch("");
    setFilterError("");
    setExportError("");
  };

  const d1Query = useAuthQuery(
    (signal) =>
      ReportAPIs.getD1DistrictInvoices(
        {
          district: districtFilter || undefined,
          status: statusFilter || undefined,
          type: typeFilter || undefined,
          from: appliedFrom || undefined,
          to: appliedTo || undefined,
          sortBy: sortBy || undefined,
          sortDir,
          page,
          pageSize,
        },
        signal
      ),
    [activeTab, districtFilter, statusFilter, typeFilter, appliedFrom, appliedTo, sortBy, sortDir, page, pageSize],
    { enabled: activeTab === "d1" }
  );

  const d3Query = useAuthQuery(
    (signal) =>
      ReportAPIs.getD3MaintenanceAudit(
        {
          district: districtFilter || undefined,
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
    [activeTab, districtFilter, statusFilter, appliedSearch, appliedFrom, appliedTo, sortBy, sortDir, page, pageSize],
    { enabled: activeTab === "d3" }
  );

  const d4Query = useAuthQuery(
    (signal) =>
      ReportAPIs.getD4GovernanceLedger(
        {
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
        },
        signal
      ),
    [activeTab, recipientRoleFilter, penaltyTypeFilter, sourceFilter, appliedSearch, appliedFrom, appliedTo, sortBy, sortDir, page, pageSize],
    { enabled: activeTab === "d4" }
  );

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
  };

  const handleExportCsv = async () => {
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
    } catch (err) {
      setExportError(getErrorMessage(err, "Failed to export CSV."));
    } finally {
      setExporting(false);
    }
  };

  const d1Columns: DataTableColumn<D1DistrictInvoiceRow>[] = [
    { key: "district", header: "District", sortKey: "district", render: (r) => <strong>{r.district}</strong> },
    { key: "status", header: "Invoice Status", sortKey: "status", render: (r) => <StatusBadge status={r.status} /> },
    { key: "type", header: "Invoice Type", sortKey: "type", render: (r) => r.type },
    { key: "count", header: "Invoices", sortKey: "invoicecount", align: "right", render: (r) => r.invoiceCount },
    { key: "orig", header: "Original", align: "right", render: (r) => formatCurrency(r.originalTotal) },
    { key: "adj", header: "Adjustments", align: "right", render: (r) => formatCurrency(r.netAdjustments) },
    { key: "billed", header: "Billed Total", sortKey: "billedtotal", align: "right", render: (r) => <strong>{formatCurrency(r.billedTotal)}</strong> },
    { key: "paid", header: "Paid Total", sortKey: "paidtotal", align: "right", render: (r) => formatCurrency(r.paidTotal) },
    { key: "due", header: "Balance Due", sortKey: "balancedue", align: "right", render: (r) => formatCurrency(r.balanceDue) },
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
    {
      key: "parties",
      header: "Tenant / Landlord",
      render: (r) => (
        <div>
          <div>T: {r.tenantName}</div>
          <div className="field-hint">L: {r.landlordName}</div>
        </div>
      ),
    },
    { key: "desc", header: "Issue", render: (r) => truncateText(r.description, 55) },
    { key: "status", header: "Status", sortKey: "status", render: (r) => <StatusBadge status={r.status} /> },
    {
      key: "dates",
      header: "Requested / Days",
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
    { key: "method", header: "Resolution Method", render: (r) => r.resolutionMethod || "—" },
    {
      key: "actual",
      header: "Actual Cost",
      sortKey: "actualcost",
      align: "right",
      render: (r) => (r.actualCost != null ? formatCurrency(r.actualCost) : "—"),
    },
    {
      key: "expense",
      header: "Landlord Expense",
      sortKey: "recordedexpense",
      align: "right",
      render: (r) => <strong>{formatCurrency(r.recordedExpense)}</strong>,
    },
  ];

  const d4Columns: DataTableColumn<D4GovernanceLedgerRow>[] = [
    { key: "role", header: "Recipient Role", sortKey: "recipientrole", render: (r) => r.recipientRole },
    {
      key: "recipient",
      header: "Recipient",
      sortKey: "recipientname",
      render: (r) => (
        <div>
          <strong>{r.recipientName}</strong>
          <div className="field-hint">@{r.recipientUserName}</div>
        </div>
      ),
    },
    { key: "type", header: "Penalty Type", sortKey: "penaltytype", render: (r) => <StatusBadge status={r.penaltyType} /> },
    { key: "source", header: "Source", sortKey: "source", render: (r) => r.source },
    { key: "admin", header: "Issuing Admin", render: (r) => r.issuingAdminName },
    { key: "reason", header: "Reason", render: (r) => truncateText(r.reason, 55) || "—" },
    { key: "amount", header: "Amount", sortKey: "amount", align: "right", render: (r) => formatCurrency(r.amount) },
    { key: "ban", header: "Ban Window / Status", render: (r) => `${r.status} · ${r.banPeriodSummary}` },
    { key: "issued", header: "Issued At", sortKey: "issuedat", render: (r) => formatDateTime(r.issuedAt) },
  ];

  const activeError =
    (activeTab === "d1" ? d1Query.error : activeTab === "d3" ? d3Query.error : d4Query.error) ||
    exportError ||
    filterError;

  const activeRefetch =
    activeTab === "d1" ? d1Query.refetch : activeTab === "d3" ? d3Query.refetch : d4Query.refetch;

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
          primaryAction={{ label: "Refresh Report", onClick: () => void activeRefetch() }}
        />
      }
    >
      <PageSeo
        title="Admin Detailed Reports Studio"
        description="Analyze district invoices (D1), maintenance audit (D3), and governance penalties ledger (D4) with charts and CSV exports."
      />

      {activeError && <div className="alert alert-error">{activeError}</div>}

      <div className={styles.tabsBar} role="tablist" aria-label="Detailed report selector">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "d1"}
          className={`${styles.tabBtn} ${activeTab === "d1" ? styles.tabBtnActive : ""}`}
          onClick={() => switchTab("d1")}
        >
          D1 · District Invoices
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "d3"}
          className={`${styles.tabBtn} ${activeTab === "d3" ? styles.tabBtnActive : ""}`}
          onClick={() => switchTab("d3")}
        >
          D3 · Maintenance Cost & SLA Audit
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "d4"}
          className={`${styles.tabBtn} ${activeTab === "d4" ? styles.tabBtnActive : ""}`}
          onClick={() => switchTab("d4")}
        >
          D4 · Governance & Penalties Ledger
        </button>
      </div>

      {activeTab === "d1" && (
        <div className="statsRow">
          <StatCard label="Invoices Count" value={d1Query.data?.summary.totalInvoices ?? 0} variant="primary" />
          <StatCard label="Total Billed" value={formatCurrency(d1Query.data?.summary.totalBilled ?? 0)} />
          <StatCard label="Total Paid" value={formatCurrency(d1Query.data?.summary.totalPaid ?? 0)} variant="success" />
          <StatCard label="Balance Due" value={formatCurrency(d1Query.data?.summary.totalBalanceDue ?? 0)} variant="warning" />
        </div>
      )}

      {activeTab === "d3" && (
        <div className="statsRow">
          <StatCard label="Requests" value={d3Query.data?.summary.totalRequests ?? 0} variant="primary" />
          <StatCard label="Resolved / Closed" value={d3Query.data?.summary.resolvedRequests ?? 0} variant="success" />
          <StatCard label="Avg Resolution" value={`${d3Query.data?.summary.avgResolutionDays ?? 0} days`} />
          <StatCard label="Recorded Landlord Expenses" value={formatCurrency(d3Query.data?.summary.totalRecordedExpense ?? 0)} />
        </div>
      )}

      {activeTab === "d4" && (
        <div className="statsRow">
          <StatCard label="Total Entries" value={d4Query.data?.summary.totalEntries ?? 0} variant="primary" />
          <StatCard label="Direct / Complaint" value={`${d4Query.data?.summary.directCount ?? 0} / ${d4Query.data?.summary.complaintLinkedCount ?? 0}`} />
          <StatCard label="Total Additions" value={formatCurrency(d4Query.data?.summary.totalAdditionsAmount ?? 0)} variant="warning" />
          <StatCard label="Bans Recorded" value={d4Query.data?.summary.bansCount ?? 0} variant="danger" />
        </div>
      )}

      <div className={styles.stackGap}>
        {activeTab === "d1" && (
          <ChartCard
            title="District Billing vs. Collections Chart (D1)"
            subtitle="Billed Total, Paid Total, and Balance Due per District"
            loading={d1Query.loading}
            isEmpty={!d1Query.data || d1Query.data.districtChartSeries.length === 0}
          >
            {d1Query.data && (
              <ResponsiveContainer width="100%" height={270}>
                <BarChart data={d1Query.data.districtChartSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                  <XAxis dataKey="district" />
                  <YAxis />
                  <Tooltip formatter={(val) => formatChartValue(val, true)} />
                  <Legend />
                  <Bar dataKey="billedTotal" name="Billed Total" fill="#2563eb" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="paidTotal" name="Paid Total" fill="#10b981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="balanceDue" name="Balance Due" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </ChartCard>
        )}

        {activeTab === "d3" && (
          <ChartCard
            title="Maintenance Cost & Landlord Expense by Property (D3)"
            subtitle="Comparing Actual Repair Cost vs. Recorded Landlord Expenses"
            loading={d3Query.loading}
            isEmpty={!d3Query.data || d3Query.data.propertyCostChart.length === 0}
          >
            {d3Query.data && (
              <ResponsiveContainer width="100%" height={270}>
                <BarChart data={d3Query.data.propertyCostChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                  <XAxis dataKey="propertyAddress" />
                  <YAxis />
                  <Tooltip formatter={(val) => formatChartValue(val, true)} />
                  <Legend />
                  <Bar dataKey="totalActualCost" name="Actual Cost" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="totalRecordedExpense" name="Recorded Expense" fill="#ef4444" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </ChartCard>
        )}

        {activeTab === "d4" && (
          <ChartCard
            title="Governance Actions by Role, Type & Source (D4)"
            subtitle="Direct Admin penalties vs. Complaint-linked penalties & bans"
            loading={d4Query.loading}
            isEmpty={!d4Query.data || d4Query.data.sourceBreakdownChart.length === 0}
          >
            {d4Query.data && (
              <ResponsiveContainer width="100%" height={270}>
                <BarChart data={d4Query.data.sourceBreakdownChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                  <XAxis dataKey="category" />
                  <YAxis />
                  <Tooltip formatter={(val) => formatChartValue(val)} />
                  <Legend />
                  <Bar dataKey="directCount" name="Direct" stackId="s" fill="#2563eb" />
                  <Bar dataKey="complaintCount" name="Complaint-Linked" stackId="s" fill="#8b5cf6" />
                </BarChart>
              </ResponsiveContainer>
            )}
          </ChartCard>
        )}

        <LongSection
          title={
            activeTab === "d1"
              ? "D1 · District Invoices Grouped Table"
              : activeTab === "d3"
              ? "D3 · Platform Maintenance Audit Table"
              : "D4 · Governance & Penalties Ledger Table"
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
            {(activeTab === "d3" || activeTab === "d4") && (
              <label className={styles.field}>
                Keyword Search
                <input
                  type="text"
                  placeholder="Name, property, description, reason..."
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                />
              </label>
            )}

            {(activeTab === "d1" || activeTab === "d3") && (
              <label className={styles.field}>
                District
                <select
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
                <label className={styles.field}>
                  Invoice Status
                  <select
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
                <label className={styles.field}>
                  Invoice Type
                  <select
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
            )}

            {activeTab === "d4" && (
              <>
                <label className={styles.field}>
                  Recipient Role
                  <select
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
                <label className={styles.field}>
                  Penalty Type
                  <select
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
                <label className={styles.field}>
                  Source
                  <select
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
              loading={d1Query.loading}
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

          {activeTab === "d4" && (
            <DataTable
              rows={d4Query.data?.data.items ?? []}
              columns={d4Columns}
              rowKey={(r) => String(r.penaltyId)}
              loading={d4Query.loading}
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
