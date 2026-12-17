import React, { useMemo, useState } from "react";
import { NavLink } from "react-router-dom";
import { EmptyState } from "../../../components/common/EmptyState";
import { ErrorState } from "../../../components/common/ErrorState";
import { PageSeo } from "../../../components/common/PageSeo";
import { Pagination } from "../../../components/common/Pagination";
import { ConfirmModal } from "../../../components/modal/ConfirmModal";
import { TableSkeleton } from "../../../components/skeleton";
import { StatusBadge } from "../../../components/StatusBadge";
import { DEFAULT_ADMIN_PAGE_SIZE } from "../../../constants/pagination";
import { ROUTES } from "../../../constants/routes";
import { useAuthQuery } from "../../../hooks/useAuthQuery";
import { useToast } from "../../../hooks/useToast";
import { queryClient } from "../../../hooks/queryClient";
import { queryKeys } from "../../../hooks/queryKeys";
import { getErrorMessage } from "../../../utils/ErrorHandling";
import { formatDateTime } from "../../../utils/Formatter";
import { governanceApi } from "../../../services/apis/shared/GovernanceAPIs";
import { IssueBanModal } from "./components/IssueBanModal";
import type { BanRecord } from "../../../types/dtos/GovernanceDtos";
import styles from "./AdminBansPage.module.css";

export const AdminBansPage: React.FC = () => {
  const toast = useToast();

  const [scope, setScope] = useState<"active" | "history" | "all">("active");
  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_ADMIN_PAGE_SIZE);
  const [issueOpen, setIssueOpen] = useState(false);

  const [liftTarget, setLiftTarget] = useState<BanRecord | null>(null);
  const [lifting, setLifting] = useState(false);

  const filterParams = useMemo(
    () => ({
      activeOnly: scope === "active" ? true : scope === "history" ? false : undefined,
      search: appliedSearch || undefined,
      page,
      pageSize,
    }),
    [scope, appliedSearch, page, pageSize]
  );

  const { data, isPending, isFetching, isError, error, refetch } = useAuthQuery(
    (signal) => governanceApi.getAdminBans(filterParams, signal),
    queryKeys.governance.adminBans(filterParams)
  );

  const bans = data?.items ?? [];

  const handleConfirmLift = async () => {
    if (!liftTarget) return;
    setLifting(true);
    try {
      await governanceApi.liftBan(liftTarget.userId);
      toast.success(`Ban lifted for ${liftTarget.userFullName}. Account access has been restored.`);
      setLiftTarget(null);
      await queryClient.invalidateQueries({ queryKey: queryKeys.governance.all });
      await queryClient.invalidateQueries({ queryKey: queryKeys.users.all });
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to lift ban."));
      setLiftTarget(null);
    } finally {
      setLifting(false);
    }
  };

  return (
    <div className={styles.pageContainer}>
      <PageSeo title="User Bans Management" />
      <div className="page-header">
        <div>
          <h2>User Bans Management</h2>
          <p className="subtitle">
            Enforce temporary or permanent bans on penalized Tenants and Landlords, or lift active
            bans early
            {isFetching && !isPending ? " · Refreshing..." : ""}
          </p>
        </div>
        <button type="button" className="btn btn-danger" onClick={() => setIssueOpen(true)}>
          + Issue Ban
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
        <div className="tabs">
          <button
            type="button"
            className={`tab-btn ${scope === "active" ? "active" : ""}`}
            onClick={() => {
              setScope("active");
              setPage(1);
            }}
          >
            Active Bans
          </button>
          <button
            type="button"
            className={`tab-btn ${scope === "history" ? "active" : ""}`}
            onClick={() => {
              setScope("history");
              setPage(1);
            }}
          >
            Ban History (Lifted / Expired)
          </button>
          <button
            type="button"
            className={`tab-btn ${scope === "all" ? "active" : ""}`}
            onClick={() => {
              setScope("all");
              setPage(1);
            }}
          >
            All Bans
          </button>
        </div>

        <form
          className="toolbar"
          onSubmit={(e) => {
            e.preventDefault();
            setAppliedSearch(searchInput.trim());
            setPage(1);
          }}
        >
          <input
            type="search"
            aria-label="Search bans"
            placeholder="Search by full name, username, email, or reason..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
          <button type="submit" className="btn btn-primary">
            Search
          </button>
          <button type="button" className="btn btn-outline" onClick={refetch}>
            Refresh
          </button>
        </form>

        {isPending && !data ? (
          <TableSkeleton rows={6} columns={7} label="Loading ban records..." />
        ) : isError && !data ? (
          <ErrorState error={error} fallbackMessage="Failed to load user bans." onRetry={refetch} />
        ) : bans.length === 0 ? (
          <EmptyState
            title="No ban records"
            description={
              scope === "active"
                ? "There are currently no active user bans."
                : "No ban records match your search."
            }
          />
        ) : (
          <>
            <div className="table-wrap">
              <table data-testid="admin-bans-table">
                <thead>
                  <tr>
                    <th>User & Role</th>
                    <th>Ban Scope & Window</th>
                    <th>Status</th>
                    <th>Reason & Source</th>
                    <th>Prior Penalties</th>
                    <th>Issued By</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {bans.map((b) => (
                    <tr key={b.penaltyId}>
                      <td>
                        <strong>{b.userFullName}</strong>
                        <div className="field-hint">
                          @{b.userName} · {b.email}
                        </div>
                        <div style={{ marginTop: "0.2rem" }}>
                          <span className={`role-badge role-${b.userRole.toLowerCase()}`}>
                            {b.userRole}
                          </span>
                        </div>
                      </td>
                      <td>
                        {b.isPermanentBan ? (
                          <StatusBadge status="Banned" />
                        ) : (
                          <strong>Temporary Ban</strong>
                        )}
                        <div className="field-hint" style={{ marginTop: "0.2rem" }}>
                          {b.isPermanentBan
                            ? "Permanent — no automatic expiry"
                            : b.banEndAt
                              ? `Expires: ${formatDateTime(b.banEndAt)}`
                              : "—"}
                        </div>
                        {b.banStartAt && (
                          <div className="field-hint">Started: {formatDateTime(b.banStartAt)}</div>
                        )}
                      </td>
                      <td>
                        <StatusBadge status={b.banStatus || "Active"} />
                        {b.banLiftedAt && (
                          <div className="field-hint" style={{ marginTop: "0.2rem" }}>
                            Lifted {formatDateTime(b.banLiftedAt)}
                            {b.banLiftedByName ? ` by ${b.banLiftedByName}` : ""}
                          </div>
                        )}
                      </td>
                      <td style={{ maxWidth: 280 }}>
                        <div style={{ marginBottom: "0.25rem" }}>
                          <StatusBadge status={b.source} />
                        </div>
                        <div>{b.reason || "—"}</div>
                        {b.complaintSummary && (
                          <div className="field-hint">Complaint: {b.complaintSummary}</div>
                        )}
                      </td>
                      <td>
                        <strong>{b.priorPenaltyCount}</strong>
                      </td>
                      <td>
                        <strong>{b.adminName}</strong>
                        <div className="field-hint">{formatDateTime(b.issuedAt)}</div>
                      </td>
                      <td>
                        {b.banStatus === "Active" ? (
                          <button
                            type="button"
                            className="btn btn-success btn-sm"
                            onClick={() => setLiftTarget(b)}
                          >
                            Lift Ban
                          </button>
                        ) : (
                          <span className="field-hint">Closed</span>
                        )}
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

      <IssueBanModal
        open={issueOpen}
        onClose={() => setIssueOpen(false)}
        onBanned={() => {
          toast.success("User ban issued successfully.");
          setScope("active");
          setPage(1);
          void queryClient.invalidateQueries({ queryKey: queryKeys.governance.all });
        }}
      />

      <ConfirmModal
        open={Boolean(liftTarget)}
        title="Lift User Ban Early"
        message={
          liftTarget
            ? `Lift the active ban on ${liftTarget.userFullName} and restore their account status to Active?`
            : ""
        }
        confirmLabel="Lift Ban"
        variant="success"
        busy={lifting}
        onConfirm={handleConfirmLift}
        onCancel={() => setLiftTarget(null)}
      />
    </div>
  );
};
