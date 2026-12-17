import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { SubBanner } from "../../../components/banner/SubBanner";
import { StatCard } from "../../../components/card/StatCard";
import { PageSeo } from "../../../components/common/PageSeo";
import { Pagination } from "../../../components/common/Pagination";
import { Layout } from "../../../components/layout/Layout";
import { LongSection } from "../../../components/section/LongSection";
import { QuickInfoSection } from "../../../components/section/QuickInfoSection";
import { StatusBadge } from "../../../components/StatusBadge";
import { useAuthQuery } from "../../../hooks/useAuthQuery";
import { TenantMaintenanceAPIs } from "../../../services/apis/tenant/TenantMaintenanceAPIs";
import { formatCurrency, formatDate, truncateText } from "../../../utils/Formatter";
import styles from "./TenantMaintenanceListPage.module.css";

export const TenantMaintenanceListPage: React.FC = () => {
  const navigate = useNavigate();
  const [statusFilter, setStatusFilter] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const { data, loading, error, refetch } = useAuthQuery(
    (signal) =>
      TenantMaintenanceAPIs.getMyRequests(
        {
          status: statusFilter || undefined,
          search: appliedSearch || undefined,
          page,
          pageSize,
        },
        signal
      ),
    [statusFilter, appliedSearch, page, pageSize]
  );

  const items = data?.items ?? [];
  const totalCount = data?.totalCount ?? 0;
  const openCount = items.filter((i) => i.status === "Open" || i.status === "In Progress").length;
  const resolvedCount = items.filter((i) => i.status === "Resolved").length;
  const closedCount = items.filter((i) => i.status === "Closed").length;

  return (
    <Layout
      banner={
        <SubBanner
          title="My Maintenance Requests"
          subtitle="Report repair issues on your active leases and confirm completed fixes"
          primaryAction={{
            label: "+ Report Issue",
            onClick: () => navigate("/tenant/maintenance/new"),
          }}
        />
      }
    >
      <PageSeo
        title="My Maintenance"
        description="Track and submit maintenance requests for your rented properties."
      />

      {error && <div className="alert alert-error">{error}</div>}

      <div className="statsRow">
        <StatCard label="Total Requests" value={totalCount} variant="primary" />
        <StatCard label="Open / In Progress" value={openCount} variant="warning" />
        <StatCard label="Awaiting Confirmation" value={resolvedCount} variant="success" />
        <StatCard label="Closed" value={closedCount} />
      </div>

      <div className="contentGrid">
        <LongSection
          title="Submitted Requests"
          subtitle="Select any request to inspect repair details or confirm completion"
          headerAction={
            <button type="button" className="btn btn-outline btn-sm" onClick={() => void refetch()}>
              Refresh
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
              className={styles.searchInput}
              placeholder="Search by issue, property address, or district..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
            <select
              aria-label="Filter by status"
              className={styles.statusSelect}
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
              Search
            </button>
            {(statusFilter || appliedSearch) && (
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => {
                  setStatusFilter("");
                  setSearchInput("");
                  setAppliedSearch("");
                  setPage(1);
                }}
              >
                Reset
              </button>
            )}
          </form>

          {loading ? (
            <p className={styles.emptyText}>Loading your maintenance requests...</p>
          ) : items.length === 0 ? (
            <p className={styles.emptyText}>
              No maintenance requests match your filters. Need a repair?{" "}
              <Link to="/tenant/maintenance/new">Report an issue</Link>.
            </p>
          ) : (
            <>
              <div className={styles.tableWrap}>
                <table>
                  <thead>
                    <tr>
                      <th>Property</th>
                      <th>Issue</th>
                      <th>Reported</th>
                      <th>Estimated / Actual</th>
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
                            {req.district} · Landlord: {req.landlordName}
                          </div>
                        </td>
                        <td>{truncateText(req.description, 75)}</td>
                        <td>{formatDate(req.requestDate)}</td>
                        <td>
                          {req.actualCost != null
                            ? formatCurrency(req.actualCost)
                            : req.estimatedCost != null
                            ? `Est. ${formatCurrency(req.estimatedCost)}`
                            : "—"}
                        </td>
                        <td>
                          <StatusBadge status={req.status} />
                        </td>
                        <td>
                          <Link
                            to={`/tenant/maintenance/${req.reqId}`}
                            className="btn btn-outline btn-sm"
                          >
                            {req.status === "Resolved" ? "Review & Close" : "View Details"}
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
          title="How Maintenance Works"
          subtitle="From reporting to verified repair"
          items={[
            { label: "1. Submit", value: "Select an active lease & describe issue" },
            { label: "2. In Progress", value: "Landlord inspects & schedules repair" },
            { label: "3. Resolved", value: "Landlord completes repair" },
            { label: "4. Closed", value: "You confirm the fix is complete" },
          ]}
          footer={
            <Link to="/leases" className="btn btn-outline full-width" style={{ textAlign: "center" }}>
              View My Leases
            </Link>
          }
        />
      </div>
    </Layout>
  );
};
