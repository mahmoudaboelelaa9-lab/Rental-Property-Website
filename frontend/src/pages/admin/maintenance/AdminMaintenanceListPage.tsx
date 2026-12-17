import React, { useState } from "react";
import { SubBanner } from "../../../components/banner/SubBanner";
import { StatCard } from "../../../components/card/StatCard";
import { EmptyState } from "../../../components/common/EmptyState";
import { ErrorState } from "../../../components/common/ErrorState";
import { PageSeo } from "../../../components/common/PageSeo";
import { Pagination } from "../../../components/common/Pagination";
import { Layout } from "../../../components/layout/Layout";
import { LongSection } from "../../../components/section/LongSection";
import { QuickInfoSection } from "../../../components/section/QuickInfoSection";
import { StatCardSkeleton, TableSkeleton } from "../../../components/skeleton";
import { StatusBadge } from "../../../components/StatusBadge";
import { DEFAULT_ADMIN_PAGE_SIZE } from "../../../constants/pagination";
import { useAuthQuery } from "../../../hooks/useAuthQuery";
import { queryKeys } from "../../../hooks/queryKeys";
import { AdminMaintenanceAPIs } from "../../../services/apis/admin/AdminMaintenanceAPIs";
import { formatCurrency, formatDate, truncateText } from "../../../utils/Formatter";
import styles from "./AdminMaintenanceListPage.module.css";

export const AdminMaintenanceListPage: React.FC = () => {
  const [statusFilter, setStatusFilter] = useState("");
  const [districtFilter, setDistrictFilter] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [appliedDistrict, setAppliedDistrict] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_ADMIN_PAGE_SIZE);

  const { data, isPending, isFetching, isError, parsedError, refetch } = useAuthQuery(
    (signal) =>
      AdminMaintenanceAPIs.getAllRequests(
        {
          status: statusFilter || undefined,
          district: appliedDistrict || undefined,
          search: appliedSearch || undefined,
          page,
          pageSize,
        },
        signal
      ),
    queryKeys.maintenance.admin({ statusFilter, appliedDistrict, appliedSearch, page, pageSize })
  );

  const items = data?.items ?? [];
  const totalCount = data?.totalCount ?? 0;
  const openOrProgress = items.filter(
    (r) => r.status === "Open" || r.status === "In Progress"
  ).length;
  const resolvedOrClosed = items.filter(
    (r) => r.status === "Resolved" || r.status === "Closed"
  ).length;
  const pageExpenseTotal = items.reduce((sum, r) => sum + r.recordedExpense, 0);

  const resetFilters = () => {
    setStatusFilter("");
    setDistrictFilter("");
    setAppliedDistrict("");
    setSearchInput("");
    setAppliedSearch("");
    setPage(1);
  };

  return (
    <Layout
      banner={
        <SubBanner
          title="Platform Maintenance Oversight"
          subtitle="Monitor maintenance requests, resolution methods, and Landlord repair expenses across all districts"
        />
      }
    >
      <PageSeo
        title="Admin Maintenance Oversight"
        description="Platform-wide oversight of tenant maintenance requests and landlord repair expenses."
      />

      {isPending ? (
        <StatCardSkeleton count={4} label="Loading maintenance metrics..." />
      ) : (
        <div className="statsRow">
          <StatCard label="Total Requests" value={totalCount} variant="primary" />
          <StatCard label="Open / In Progress (Page)" value={openOrProgress} variant="warning" />
          <StatCard label="Resolved / Closed (Page)" value={resolvedOrClosed} variant="success" />
          <StatCard
            label="Logged Landlord Expenses (Page)"
            value={formatCurrency(pageExpenseTotal)}
          />
        </div>
      )}

      <div className="contentGrid">
        <LongSection
          title="All Maintenance Requests"
          headerAction={
            <button type="button" className="btn btn-outline btn-sm" onClick={() => void refetch()}>
              {isFetching && !isPending ? "Refreshing..." : "Refresh"}
            </button>
          }
        >
          <form
            className={styles.toolbar}
            onSubmit={(e) => {
              e.preventDefault();
              setPage(1);
              setAppliedSearch(searchInput.trim());
              setAppliedDistrict(districtFilter.trim());
            }}
          >
            <input
              type="text"
              aria-label="Search maintenance requests"
              className={styles.searchInput}
              placeholder="Search tenant, landlord, property, or description..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
            <input
              type="text"
              aria-label="Filter by district"
              className={styles.selectField}
              placeholder="District..."
              value={districtFilter}
              onChange={(e) => setDistrictFilter(e.target.value)}
            />
            <select
              aria-label="Filter by status"
              className={styles.selectField}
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
            <button type="submit" className="btn btn-primary">
              Apply
            </button>
            {(statusFilter || appliedDistrict || appliedSearch) && (
              <button type="button" className="btn btn-outline" onClick={resetFilters}>
                Reset
              </button>
            )}
          </form>

          {isPending ? (
            <TableSkeleton rows={6} columns={7} label="Loading platform maintenance requests..." />
          ) : isError ? (
            <ErrorState error={parsedError} onRetry={() => void refetch()} />
          ) : items.length === 0 ? (
            <EmptyState
              title="No Maintenance Requests Found"
              description="No maintenance requests match your selected filters."
              actionLabel={
                statusFilter || appliedDistrict || appliedSearch ? "Reset Filters" : undefined
              }
              onAction={statusFilter || appliedDistrict || appliedSearch ? resetFilters : undefined}
            />
          ) : (
            <>
              <div className={styles.tableWrap}>
                <table>
                  <thead>
                    <tr>
                      <th>Property</th>
                      <th>Tenant / Landlord</th>
                      <th>Issue</th>
                      <th>Reported / Resolved</th>
                      <th>Actual Cost</th>
                      <th>Method</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((req) => (
                      <tr key={req.reqId}>
                        <td>
                          <strong>{req.propertyAddress}</strong>
                          <div className="field-hint">{req.district}</div>
                        </td>
                        <td>
                          <div>T: {req.tenantName}</div>
                          <div className="field-hint">L: {req.landlordName}</div>
                        </td>
                        <td>{truncateText(req.description, 65)}</td>
                        <td>
                          <div>{formatDate(req.requestDate)}</div>
                          {req.resolvedDate && (
                            <div className="field-hint">Res: {formatDate(req.resolvedDate)}</div>
                          )}
                        </td>
                        <td>
                          {req.actualCost != null
                            ? formatCurrency(req.actualCost)
                            : req.estimatedCost != null
                              ? `Est. ${formatCurrency(req.estimatedCost)}`
                              : "—"}
                        </td>
                        <td>{req.resolutionMethod || "—"}</td>
                        <td>
                          <StatusBadge status={req.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <Pagination
                page={data?.page ?? page}
                totalPages={data?.totalPages ?? 1}
                totalCount={totalCount}
                pageSize={data?.pageSize ?? pageSize}
                onPageChange={setPage}
                onPageSizeChange={(nextSize) => {
                  setPage(1);
                  setPageSize(nextSize);
                }}
              />
            </>
          )}
        </LongSection>

        <QuickInfoSection
          title="Governance Notes"
          items={[
            { label: "Cost Accounting", value: "Recorded strictly in Landlord Expenses" },
            { label: "SP Pipeline", value: "sp_Maintenance_RecordCost" },
            { label: "Scope", value: "Read-only platform oversight" },
          ]}
        />
      </div>
    </Layout>
  );
};
