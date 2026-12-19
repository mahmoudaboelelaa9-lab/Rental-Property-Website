import React, { useMemo, useState } from "react";
import { NavLink } from "react-router-dom";
import { EmptyState } from "../../../components/common/EmptyState";
import { ErrorState } from "../../../components/common/ErrorState";
import { PageSeo } from "../../../components/common/PageSeo";
import { Pagination } from "../../../components/common/Pagination";
import { TableSkeleton } from "../../../components/skeleton";
import { StatusBadge } from "../../../components/StatusBadge";
import { DEFAULT_ADMIN_PAGE_SIZE } from "../../../constants/pagination";
import { ROUTES } from "../../../constants/routes";
import { useAuthQuery } from "../../../hooks/useAuthQuery";
import { queryKeys } from "../../../hooks/queryKeys";
import { formatDateTime } from "../../../utils/Formatter";
import { governanceApi } from "../../../services/apis/shared/GovernanceAPIs";
import { IssuePenaltyModal } from "./components/IssuePenaltyModal";
import styles from "./AdminPenaltiesPage.module.css";

export const AdminPenaltiesPage: React.FC = () => {
  const [recipientRole, setRecipientRole] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [sourceFilter, setSourceFilter] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_ADMIN_PAGE_SIZE);
  const [issueOpen, setIssueOpen] = useState(false);

  const filterParams = useMemo(
    () => ({
      recipientRole: recipientRole || undefined,
      type: typeFilter || undefined,
      source: sourceFilter || undefined,
      search: appliedSearch || undefined,
      page,
      pageSize,
    }),
    [recipientRole, typeFilter, sourceFilter, appliedSearch, page, pageSize]
  );

  const { data, isPending, isFetching, isError, error, refetch } = useAuthQuery(
    (signal) => governanceApi.getAdminPenalties(filterParams, signal),
    queryKeys.governance.adminPenalties(filterParams)
  );

  const penalties = data?.items ?? [];

  return (
    <div className={styles.pageContainer}>
      <PageSeo title="Penalties Management" />
      <div className="page-header">
        <div>
          <h2>Penalties Management</h2>
          <p className="subtitle">
            Issue Direct or Complaint-linked penalties (Tenant Invoices vs. Landlord Expenses)
            {isFetching && !isPending ? " · Refreshing..." : ""}
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setIssueOpen(true)}>
          + Issue Penalty
        </button>
      </div>

      <div className="subnav-links">
        <NavLink
          to={ROUTES.ADMIN.PENALTIES}
          className={({ isActive }) => `subnav-link${isActive ? " active" : ""}`}
        >
          Penalties Ledger
        </NavLink>
        <NavLink
          to={ROUTES.ADMIN.BANS}
          className={({ isActive }) => `subnav-link${isActive ? " active" : ""}`}
        >
          User Bans Management
        </NavLink>
      </div>

      <div className="card">
        <form
          className="toolbar"
          style={{ flexWrap: "wrap" }}
          onSubmit={(e) => {
            e.preventDefault();
            setAppliedSearch(searchInput.trim());
            setPage(1);
          }}
        >
          <input
            type="search"
            aria-label="Search penalties"
            placeholder="Search by recipient name, username, admin, or reason..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
          <select
            aria-label="Filter by recipient role"
            value={recipientRole}
            onChange={(e) => {
              setRecipientRole(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Recipients</option>
            <option value="Tenant">Tenant</option>
            <option value="Landlord">Landlord</option>
          </select>
          <select
            aria-label="Filter by penalty type"
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Types</option>
            <option value="Addition">Addition</option>
            <option value="Deduction">Deduction</option>
            <option value="Ban">Ban</option>
          </select>
          <select
            aria-label="Filter by penalty source"
            value={sourceFilter}
            onChange={(e) => {
              setSourceFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Sources</option>
            <option value="Direct">Direct (No Complaint)</option>
            <option value="Complaint">Complaint-Linked</option>
          </select>
          <button type="submit" className="btn btn-primary">
            Filter
          </button>
          <button type="button" className="btn btn-outline" onClick={refetch}>
            Refresh
          </button>
        </form>

        {isPending && !data ? (
          <TableSkeleton rows={6} columns={6} label="Loading penalties..." />
        ) : isError && !data ? (
          <ErrorState
            error={error}
            fallbackMessage="Failed to load penalties ledger."
            onRetry={refetch}
          />
        ) : penalties.length === 0 ? (
          <EmptyState
            title="No penalties found"
            description="No penalties match your filter criteria."
          />
        ) : (
          <>
            <div className="table-wrap">
              <table data-testid="admin-penalties-table">
                <thead>
                  <tr>
                    <th>Recipient</th>
                    <th>Source & Type</th>
                    <th>Amount / Ban Details</th>
                    <th>Reason</th>
                    <th>Accounting / Complaint Link</th>
                    <th>Issued By & Date</th>
                  </tr>
                </thead>
                <tbody>
                  {penalties.map((p) => (
                    <tr key={p.penaltyId}>
                      <td>
                        <strong>{p.recipientName}</strong>
                        <div style={{ marginTop: "0.2rem" }}>
                          <span className={`role-badge role-${p.recipientRole.toLowerCase()}`}>
                            {p.recipientRole}
                          </span>
                        </div>
                      </td>
                      <td>
                        <div className="action-row">
                          <StatusBadge status={p.source} />
                          <StatusBadge
                            status={p.type !== "Ban" && p.amount === 0 ? "Warning" : p.type}
                          />
                        </div>
                      </td>
                      <td>
                        {p.type === "Ban" ? (
                          <div>
                            <strong>
                              {p.isPermanentBan
                                ? "Permanent Ban"
                                : p.banEndAt
                                  ? `Until ${formatDateTime(p.banEndAt)}`
                                  : "Temporary Ban"}
                            </strong>
                            {p.banStatus && (
                              <div style={{ marginTop: "0.2rem" }}>
                                <StatusBadge status={p.banStatus} />
                              </div>
                            )}
                          </div>
                        ) : p.amount === 0 ? (
                          <span className="field-hint" style={{ fontWeight: 600 }}>
                            No Financial Charge
                          </span>
                        ) : (
                          <strong>
                            {p.type === "Addition" ? "+" : "-"}
                            {p.amount.toLocaleString()} EGP
                          </strong>
                        )}
                      </td>
                      <td style={{ maxWidth: 260 }}>{p.reason || "—"}</td>
                      <td style={{ maxWidth: 260 }}>
                        {p.invoiceSummary && (
                          <div>
                            <strong>Tenant Invoice:</strong> {p.invoiceSummary}
                          </div>
                        )}
                        {p.expenseId && (
                          <div className="field-hint">
                            <strong>Landlord Expense:</strong> Logged under{" "}
                            {p.expenseCategory || "Other"} category
                          </div>
                        )}
                        {p.complaintSummary && (
                          <div className="field-hint">
                            <strong>Complaint:</strong> {p.complaintSummary}
                          </div>
                        )}
                        {!p.invoiceSummary && !p.expenseId && !p.complaintSummary && "—"}
                      </td>
                      <td>
                        <strong>{p.adminName}</strong>
                        <div className="field-hint">{formatDateTime(p.issuedAt)}</div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {data && (
              <Pagination
                page={data.page}
                totalPages={data.totalPages}
                totalCount={data.totalCount}
                pageSize={data.pageSize}
                onPageChange={setPage}
                onPageSizeChange={(next) => {
                  setPageSize(next);
                  setPage(1);
                }}
              />
            )}
          </>
        )}
      </div>

      <IssuePenaltyModal
        open={issueOpen}
        onClose={() => setIssueOpen(false)}
        onCreated={() => {
          void refetch();
        }}
      />
    </div>
  );
};
