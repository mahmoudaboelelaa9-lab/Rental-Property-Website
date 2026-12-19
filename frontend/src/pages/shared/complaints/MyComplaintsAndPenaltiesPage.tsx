import React, { useMemo, useState } from "react";
import { NavLink, useSearchParams } from "react-router-dom";
import { EmptyState } from "../../../components/common/EmptyState";
import { ErrorState } from "../../../components/common/ErrorState";
import { PageSeo } from "../../../components/common/PageSeo";
import { Pagination } from "../../../components/common/Pagination";
import { TableSkeleton } from "../../../components/skeleton";
import { StatusBadge } from "../../../components/StatusBadge";
import { DEFAULT_ADMIN_PAGE_SIZE } from "../../../constants/pagination";
import { useAuthQuery } from "../../../hooks/useAuthQuery";
import { useToast } from "../../../hooks/useToast";
import { queryClient } from "../../../hooks/queryClient";
import { queryKeys } from "../../../hooks/queryKeys";
import { formatDateTime } from "../../../utils/Formatter";
import { governanceApi } from "../../../services/apis/shared/GovernanceAPIs";
import { FileComplaintModal } from "./components/FileComplaintModal";
import styles from "./MyComplaintsAndPenaltiesPage.module.css";

interface Props {
  role: "Tenant" | "Landlord";
  view: "complaints" | "penalties";
}

export const MyComplaintsAndPenaltiesPage: React.FC<Props> = ({ role, view }) => {
  const toast = useToast();
  const [searchParams] = useSearchParams();
  const preselectedLeaseParam = searchParams.get("leaseId");
  const preselectedLeaseId = preselectedLeaseParam ? Number(preselectedLeaseParam) : undefined;

  const [complaintTab, setComplaintTab] = useState<"FiledByMe" | "FiledAgainstMe">("FiledByMe");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_ADMIN_PAGE_SIZE);
  const [modalOpen, setModalOpen] = useState(Boolean(preselectedLeaseId && view === "complaints"));

  const basePrefix = role === "Tenant" ? "/tenant" : "/landlord";
  const pageParams = useMemo(() => ({ pageNumber: page, pageSize }), [page, pageSize]);

  const complaintsQuery = useAuthQuery(
    (signal) => governanceApi.getMyComplaintsPaged(pageParams, signal),
    queryKeys.governance.myComplaints(pageParams),
    { enabled: view === "complaints" }
  );

  const penaltiesQuery = useAuthQuery(
    (signal) => governanceApi.getMyPenaltiesPaged(pageParams, signal),
    queryKeys.governance.myPenalties(pageParams),
    { enabled: view === "penalties" }
  );

  const complaints = useMemo(() => complaintsQuery.data?.items ?? [], [complaintsQuery.data]);
  const penalties = useMemo(() => penaltiesQuery.data?.items ?? [], [penaltiesQuery.data]);

  const filedByMe = useMemo(
    () =>
      complaints.filter(
        (c) =>
          (c.direction ?? (c.filedBy === role ? "FiledByMe" : "FiledAgainstMe")) === "FiledByMe"
      ),
    [complaints, role]
  );

  const filedAgainstMe = useMemo(
    () =>
      complaints.filter(
        (c) =>
          (c.direction ?? (c.filedBy === role ? "FiledByMe" : "FiledAgainstMe")) ===
          "FiledAgainstMe"
      ),
    [complaints, role]
  );

  const activeComplaints = complaintTab === "FiledByMe" ? filedByMe : filedAgainstMe;
  const activeQuery = view === "complaints" ? complaintsQuery : penaltiesQuery;

  return (
    <div className={styles.pageContainer}>
      <PageSeo title={view === "complaints" ? "My Complaints" : "My Penalties & Notices"} />
      <div className="page-header">
        <div>
          <h2>{view === "complaints" ? "My Complaints" : "My Penalties & Account Notices"}</h2>
          <p className="subtitle">
            {view === "complaints"
              ? "Review complaints you filed and complaints filed against you across your leases"
              : "Review financial adjustments, penalties, and account notices issued by administrators"}
            {activeQuery.isFetching && !activeQuery.isPending ? " · Refreshing..." : ""}
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
          + File New Complaint
        </button>
      </div>

      <div className="subnav-links">
        <NavLink
          to={`${basePrefix}/complaints`}
          onClick={() => setPage(1)}
          className={({ isActive }) => `subnav-link${isActive ? " active" : ""}`}
        >
          My Complaints
        </NavLink>
        <NavLink
          to={`${basePrefix}/penalties`}
          onClick={() => setPage(1)}
          className={({ isActive }) => `subnav-link${isActive ? " active" : ""}`}
        >
          My Penalties
        </NavLink>
      </div>

      <div className="card">
        {view === "complaints" && (
          <div className="tabs" role="tablist" aria-label="Complaint direction tabs">
            <button
              type="button"
              role="tab"
              aria-selected={complaintTab === "FiledByMe"}
              className={`tab-btn ${complaintTab === "FiledByMe" ? "active" : ""}`}
              onClick={() => setComplaintTab("FiledByMe")}
            >
              Complaints I Filed ({filedByMe.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={complaintTab === "FiledAgainstMe"}
              className={`tab-btn ${complaintTab === "FiledAgainstMe" ? "active" : ""}`}
              onClick={() => setComplaintTab("FiledAgainstMe")}
            >
              Complaints Against Me ({filedAgainstMe.length})
            </button>
          </div>
        )}

        {activeQuery.isPending && !activeQuery.data ? (
          <TableSkeleton rows={5} columns={6} label="Loading records..." />
        ) : activeQuery.isError && !activeQuery.data ? (
          <ErrorState
            error={activeQuery.error}
            fallbackMessage="Failed to load governance records."
            onRetry={activeQuery.refetch}
          />
        ) : view === "complaints" ? (
          activeComplaints.length === 0 ? (
            <EmptyState
              title="No complaints found"
              description={
                complaintTab === "FiledByMe"
                  ? 'You have not filed any complaints yet. Use "+ File New Complaint" if you need administrator assistance on a lease.'
                  : "No complaints have been filed against you across your leases."
              }
            />
          ) : (
            <>
              <div className="table-wrap">
                <table data-testid="my-complaints-table">
                  <thead>
                    <tr>
                      <th>Property & District</th>
                      <th>{complaintTab === "FiledByMe" ? "Filed Against" : "Filed By"}</th>
                      <th>Description</th>
                      <th>Status</th>
                      <th>Assigned Admin</th>
                      <th>Dates</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeComplaints.map((c) => {
                      const otherPartyName =
                        complaintTab === "FiledByMe"
                          ? c.againstName || (role === "Tenant" ? c.landlordName : c.tenantName)
                          : c.filedByName || (role === "Tenant" ? c.landlordName : c.tenantName);
                      const otherPartyRole =
                        complaintTab === "FiledByMe"
                          ? c.againstRole || (role === "Tenant" ? "Landlord" : "Tenant")
                          : c.filedBy;

                      return (
                        <tr key={c.complaintId}>
                          <td>
                            <strong>{c.propertyAddress}</strong>
                            <div className="field-hint">{c.district}</div>
                          </td>
                          <td>
                            <strong>{otherPartyName}</strong>
                            <div style={{ marginTop: "0.2rem" }}>
                              <span className={`role-badge role-${otherPartyRole.toLowerCase()}`}>
                                {otherPartyRole}
                              </span>
                            </div>
                          </td>
                          <td style={{ maxWidth: 340 }}>{c.description}</td>
                          <td>
                            <StatusBadge status={c.status} />
                          </td>
                          <td>{c.adminName || "Unassigned"}</td>
                          <td>
                            <div>Filed: {formatDateTime(c.createdAt)}</div>
                            {c.resolvedAt && (
                              <div className="field-hint">
                                Closed: {formatDateTime(c.resolvedAt)}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {complaintsQuery.data && (
                <Pagination
                  page={complaintsQuery.data.page}
                  totalPages={complaintsQuery.data.totalPages}
                  totalCount={complaintsQuery.data.totalCount}
                  pageSize={complaintsQuery.data.pageSize}
                  onPageChange={setPage}
                  onPageSizeChange={(next) => {
                    setPageSize(next);
                    setPage(1);
                  }}
                />
              )}
            </>
          )
        ) : penalties.length === 0 ? (
          <EmptyState
            title="Clean account record"
            description="You have no penalties or ban records on your account."
          />
        ) : (
          <>
            <div className="table-wrap">
              <table data-testid="my-penalties-table">
                <thead>
                  <tr>
                    <th>Date Issued</th>
                    <th>Source</th>
                    <th>Type</th>
                    <th>Amount / Ban Window</th>
                    <th>Reason</th>
                    <th>Linked Record</th>
                    <th>Issued By</th>
                  </tr>
                </thead>
                <tbody>
                  {penalties.map((p) => (
                    <tr key={p.penaltyId}>
                      <td>{formatDateTime(p.issuedAt)}</td>
                      <td>
                        <StatusBadge status={p.source} />
                      </td>
                      <td>
                        <StatusBadge
                          status={p.type !== "Ban" && p.amount === 0 ? "Warning" : p.type}
                        />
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
                              <div style={{ marginTop: "0.25rem" }}>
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
                      <td style={{ maxWidth: 280 }}>{p.reason || "—"}</td>
                      <td>
                        {p.invoiceSummary && <div>{p.invoiceSummary}</div>}
                        {p.expenseId && (
                          <div className="field-hint">
                            Recorded under Landlord Expenses ({p.expenseCategory || "Other"})
                          </div>
                        )}
                        {p.complaintSummary && (
                          <div className="field-hint">Complaint: {p.complaintSummary}</div>
                        )}
                        {!p.invoiceSummary && !p.expenseId && !p.complaintSummary && "—"}
                      </td>
                      <td>{p.adminName}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {penaltiesQuery.data && (
              <Pagination
                page={penaltiesQuery.data.page}
                totalPages={penaltiesQuery.data.totalPages}
                totalCount={penaltiesQuery.data.totalCount}
                pageSize={penaltiesQuery.data.pageSize}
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

      <FileComplaintModal
        open={modalOpen}
        preselectedLeaseId={preselectedLeaseId}
        onClose={() => setModalOpen(false)}
        onCreated={() => {
          toast.success(
            "Complaint submitted successfully. An administrator will review it shortly."
          );
          setComplaintTab("FiledByMe");
          void queryClient.invalidateQueries({ queryKey: queryKeys.governance.all });
        }}
      />
    </div>
  );
};
