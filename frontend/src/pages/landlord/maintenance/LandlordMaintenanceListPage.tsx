import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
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
import { propertiesApi } from "../../../services/apis/shared/PropertyAPIs";
import { useAuthQuery } from "../../../hooks/useAuthQuery";
import { queryKeys } from "../../../hooks/queryKeys";
import { LandlordMaintenanceAPIs } from "../../../services/apis/landlord/LandlordMaintenanceAPIs";
import { formatCurrency, formatDate, truncateText } from "../../../utils/Formatter";
import styles from "./LandlordMaintenanceListPage.module.css";

export const LandlordMaintenanceListPage: React.FC = () => {
  const [statusFilter, setStatusFilter] = useState("");
  const [propertyFilter, setPropertyFilter] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_ADMIN_PAGE_SIZE);

  const propertiesQuery = useQuery({
    queryKey: queryKeys.properties.landlordList({ options: true }),
    queryFn: ({ signal }) => propertiesApi.getLandlordProperties(signal),
  });
  const properties = propertiesQuery.data ?? [];

  const { data, isPending, isFetching, isError, parsedError, refetch } = useAuthQuery(
    (signal) =>
      LandlordMaintenanceAPIs.getRequests(
        {
          status: statusFilter || undefined,
          propertyId: propertyFilter ? Number(propertyFilter) : undefined,
          search: appliedSearch || undefined,
          page,
          pageSize,
        },
        signal
      ),
    queryKeys.maintenance.landlord({ statusFilter, propertyFilter, appliedSearch, page, pageSize })
  );

  const items = data?.items ?? [];
  const totalCount = data?.totalCount ?? 0;
  const openCount = items.filter((i) => i.status === "Open").length;
  const inProgressCount = items.filter((i) => i.status === "In Progress").length;
  const pageExpenseSum = items.reduce((sum, i) => sum + i.recordedExpense, 0);

  const resetFilters = () => {
    setStatusFilter("");
    setPropertyFilter("");
    setSearchInput("");
    setAppliedSearch("");
    setPage(1);
  };

  return (
    <Layout
      banner={
        <SubBanner
          title="Maintenance Requests"
          subtitle="Manage tenant repair requests, assign service orders, and record costs into Property Expenses"
          actions={
            <Link to="/landlord/expenses" className="btn btn-outline">
              View Property Expenses
            </Link>
          }
        />
      }
    >
      <PageSeo
        title="Landlord Maintenance"
        description="Review and resolve maintenance requests across your rental properties."
      />

      {isPending ? (
        <StatCardSkeleton count={4} label="Loading maintenance summary..." />
      ) : (
        <div className="statsRow">
          <StatCard label="Total Requests" value={totalCount} variant="primary" />
          <StatCard label="Open Requests" value={openCount} variant="warning" />
          <StatCard label="In Progress" value={inProgressCount} variant="primary" />
          <StatCard
            label="Recorded Expenses (Page)"
            value={formatCurrency(pageExpenseSum)}
            variant="danger"
            footerLink={{ to: "/landlord/expenses", label: "Expenses Ledger" }}
          />
        </div>
      )}

      <div className="contentGrid">
        <LongSection
          title="Property Maintenance Queue"
          subtitle="Open a request to start work or resolve internally/externally via sp_Maintenance_RecordCost"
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
            }}
          >
            <input
              type="text"
              aria-label="Search maintenance queue"
              className={styles.searchInput}
              placeholder="Search tenant, property, issue, or method..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
            <select
              aria-label="Filter by property"
              className={styles.selectField}
              value={propertyFilter}
              onChange={(e) => {
                setPage(1);
                setPropertyFilter(e.target.value);
              }}
            >
              <option value="">All My Properties</option>
              {properties.map((p) => (
                <option key={p.propertyId} value={p.propertyId}>
                  {p.address} ({p.district})
                </option>
              ))}
            </select>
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
            {(statusFilter || propertyFilter || appliedSearch) && (
              <button type="button" className="btn btn-outline" onClick={resetFilters}>
                Reset
              </button>
            )}
          </form>

          {isPending ? (
            <TableSkeleton rows={6} columns={7} label="Loading maintenance requests..." />
          ) : isError ? (
            <ErrorState error={parsedError} onRetry={() => void refetch()} />
          ) : items.length === 0 ? (
            <EmptyState
              title="No Maintenance Requests Found"
              description="No maintenance requests match your filters."
              actionLabel={
                statusFilter || propertyFilter || appliedSearch ? "Reset Filters" : undefined
              }
              onAction={statusFilter || propertyFilter || appliedSearch ? resetFilters : undefined}
            />
          ) : (
            <>
              <div className={styles.tableWrap}>
                <table>
                  <thead>
                    <tr>
                      <th>Property & Tenant</th>
                      <th>Issue</th>
                      <th>Reported</th>
                      <th>Est. / Actual</th>
                      <th>Expense</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((req) => (
                      <tr key={req.reqId}>
                        <td>
                          <strong>{req.propertyAddress}</strong>
                          <div className="field-hint">
                            {req.district} · Tenant: {req.tenantName}
                          </div>
                        </td>
                        <td>
                          {truncateText(req.description, 70)}
                          {req.fromDamageReportId && (
                            <div className="field-hint">From Move-Out Damage</div>
                          )}
                        </td>
                        <td>{formatDate(req.requestDate)}</td>
                        <td>
                          {req.actualCost != null
                            ? formatCurrency(req.actualCost)
                            : req.estimatedCost != null
                              ? `Est. ${formatCurrency(req.estimatedCost)}`
                              : "—"}
                        </td>
                        <td>
                          {req.recordedExpense > 0 ? (
                            <strong>{formatCurrency(req.recordedExpense)}</strong>
                          ) : (
                            <span className="field-hint">Not logged</span>
                          )}
                        </td>
                        <td>
                          <StatusBadge status={req.status} />
                        </td>
                        <td>
                          <Link
                            to={`/landlord/maintenance/${req.reqId}`}
                            className="btn btn-primary btn-sm"
                          >
                            Manage
                          </Link>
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
          title="Expense Integration"
          subtitle="Automatic Landlord accounting"
          items={[
            { label: "Internal Order", value: "Logs as 'Service Order' expense" },
            { label: "External Repair", value: "Logs as 'Maintenance' expense" },
            { label: "Tenant Impact", value: "Zero Tenant invoices touched" },
          ]}
          footer={
            <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
              <Link
                to="/landlord/marketplace"
                className="btn btn-outline full-width"
                style={{ textAlign: "center" }}
              >
                Order from Marketplace
              </Link>
              <Link
                to="/landlord/finance"
                className="btn btn-outline full-width"
                style={{ textAlign: "center" }}
              >
                Financial Summary
              </Link>
            </div>
          }
        />
      </div>
    </Layout>
  );
};
