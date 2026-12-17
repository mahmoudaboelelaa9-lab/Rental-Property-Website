import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { EmptyState } from "../../../components/common/EmptyState";
import { ErrorState } from "../../../components/common/ErrorState";
import { PageSeo } from "../../../components/common/PageSeo";
import { Pagination } from "../../../components/common/Pagination";
import { ConfirmModal } from "../../../components/modal/ConfirmModal";
import { StatCardSkeleton, TableSkeleton } from "../../../components/skeleton";
import { DEFAULT_ADMIN_PAGE_SIZE } from "../../../constants/pagination";
import { ROUTES } from "../../../constants/routes";
import { useAuthQuery } from "../../../hooks/useAuthQuery";
import { useToast } from "../../../hooks/useToast";
import { queryClient } from "../../../hooks/queryClient";
import { queryKeys } from "../../../hooks/queryKeys";
import { getErrorMessage } from "../../../utils/ErrorHandling";
import { governanceApi } from "../../../services/apis/shared/GovernanceAPIs";
import { ComplaintQueueCard } from "./components/ComplaintQueueCard";
import { IssueBanModal } from "../bans/components/IssueBanModal";
import { IssuePenaltyModal } from "../penalties/components/IssuePenaltyModal";
import type { ComplaintItem } from "../../../types/dtos/GovernanceDtos";
import styles from "./AdminComplaintsQueuePage.module.css";

export const AdminComplaintsQueuePage: React.FC = () => {
  const navigate = useNavigate();
  const toast = useToast();

  const [statusFilter, setStatusFilter] = useState("");
  const [filedByFilter, setFiledByFilter] = useState("");
  const [districtInput, setDistrictInput] = useState("");
  const [appliedDistrict, setAppliedDistrict] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_ADMIN_PAGE_SIZE);

  const [transitionTarget, setTransitionTarget] = useState<{
    complaint: ComplaintItem;
    nextStatus: "In Progress" | "Resolved" | "Dismissed";
  } | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const [penaltyComplaint, setPenaltyComplaint] = useState<ComplaintItem | null>(null);
  const [banComplaint, setBanComplaint] = useState<ComplaintItem | null>(null);

  const filterParams = useMemo(
    () => ({
      status: statusFilter || undefined,
      filedBy: filedByFilter || undefined,
      district: appliedDistrict || undefined,
      search: appliedSearch || undefined,
      page,
      pageSize,
    }),
    [statusFilter, filedByFilter, appliedDistrict, appliedSearch, page, pageSize]
  );

  const { data, isPending, isFetching, isError, error, refetch } = useAuthQuery(
    (signal) => governanceApi.getAdminComplaints(filterParams, signal),
    queryKeys.governance.adminComplaints(filterParams)
  );

  const complaints = useMemo(() => data?.items ?? [], [data]);
  const totalCount = data?.totalCount ?? 0;

  const kpis = useMemo(() => {
    const openCount = complaints.filter((c) => c.status === "Open").length;
    const inProgressCount = complaints.filter((c) => c.status === "In Progress").length;
    const closedCount = complaints.filter(
      (c) => c.status === "Resolved" || c.status === "Dismissed"
    ).length;
    return { openCount, inProgressCount, closedCount };
  }, [complaints]);

  const handleConfirmTransition = async () => {
    if (!transitionTarget) return;
    setUpdatingStatus(true);
    try {
      await governanceApi.updateComplaintStatus(
        transitionTarget.complaint.complaintId,
        transitionTarget.nextStatus
      );
      toast.success(`Complaint marked as ${transitionTarget.nextStatus}.`);
      setTransitionTarget(null);
      await queryClient.invalidateQueries({ queryKey: queryKeys.governance.all });
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to update complaint status."));
      setTransitionTarget(null);
    } finally {
      setUpdatingStatus(false);
    }
  };

  return (
    <div className={styles.pageContainer}>
      <PageSeo title="Complaints Queue" />
      <div className="page-header">
        <div>
          <h2>Complaints Queue</h2>
          <p className="subtitle">
            Investigate Tenant & Landlord complaints and take direct enforcement actions
            {isFetching && !isPending ? " · Refreshing..." : ""}
          </p>
        </div>
      </div>

      {isPending && !data ? (
        <div className="kpi-grid">
          <StatCardSkeleton count={4} />
        </div>
      ) : (
        <div className="kpi-grid">
          <div className="kpi-card">
            <div className="kpi-label">Total Matching Complaints</div>
            <div className="kpi-value">{totalCount}</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Open (This Page)</div>
            <div className="kpi-value">{kpis.openCount}</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">In Progress (This Page)</div>
            <div className="kpi-value">{kpis.inProgressCount}</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Resolved / Dismissed (This Page)</div>
            <div className="kpi-value">{kpis.closedCount}</div>
          </div>
        </div>
      )}

      <div className="card">
        <form
          className="toolbar"
          onSubmit={(e) => {
            e.preventDefault();
            setAppliedSearch(searchInput.trim());
            setAppliedDistrict(districtInput.trim());
            setPage(1);
          }}
        >
          <input
            type="search"
            aria-label="Search complaints"
            placeholder="Search description, address, name, or username..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
          <input
            aria-label="Filter by district"
            placeholder="District..."
            value={districtInput}
            onChange={(e) => setDistrictInput(e.target.value)}
            style={{ maxWidth: 180 }}
          />
          <select
            aria-label="Filter by complaint status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Statuses</option>
            <option value="Open">Open</option>
            <option value="In Progress">In Progress</option>
            <option value="Resolved">Resolved</option>
            <option value="Dismissed">Dismissed</option>
          </select>
          <select
            aria-label="Filter by complainant role"
            value={filedByFilter}
            onChange={(e) => {
              setFiledByFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Filed By (All)</option>
            <option value="Tenant">Tenant</option>
            <option value="Landlord">Landlord</option>
          </select>
          <button type="submit" className="btn btn-primary">
            Filter
          </button>
          <button type="button" className="btn btn-outline" onClick={refetch}>
            Refresh
          </button>
        </form>

        {isPending && !data ? (
          <TableSkeleton rows={6} columns={5} label="Loading complaints..." />
        ) : isError && !data ? (
          <ErrorState
            error={error}
            fallbackMessage="Failed to load complaints queue."
            onRetry={refetch}
          />
        ) : complaints.length === 0 ? (
          <EmptyState
            title="No matching complaints"
            description="No complaints match the selected filters."
          />
        ) : (
          <>
            <div className="table-wrap">
              <table data-testid="admin-complaints-table">
                <thead>
                  <tr>
                    <th>Property & Parties</th>
                    <th>Filed By & Description</th>
                    <th>Status & Admin</th>
                    <th>Timestamps</th>
                    <th>Governance Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {complaints.map((c) => (
                    <ComplaintQueueCard
                      key={c.complaintId}
                      complaint={c}
                      onTransition={(comp, nextStatus) =>
                        setTransitionTarget({ complaint: comp, nextStatus })
                      }
                      onPenalty={setPenaltyComplaint}
                      onBan={setBanComplaint}
                      onAdjustInvoice={(comp) =>
                        navigate(
                          `${ROUTES.ADMIN.INVOICES}?leaseId=${comp.leaseId}&search=${encodeURIComponent(
                            comp.tenantUserName || comp.tenantName
                          )}&context=${encodeURIComponent(
                            `${comp.propertyAddress} — ${comp.tenantName}`
                          )}`
                        )
                      }
                    />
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
        open={Boolean(penaltyComplaint)}
        preselectedComplaint={penaltyComplaint}
        onClose={() => setPenaltyComplaint(null)}
        onCreated={() => {
          toast.success("Complaint-linked financial penalty issued successfully.");
          void queryClient.invalidateQueries({ queryKey: queryKeys.governance.all });
        }}
      />

      <IssueBanModal
        open={Boolean(banComplaint)}
        preselectedComplaint={banComplaint}
        onClose={() => setBanComplaint(null)}
        onBanned={() => {
          toast.success("Complaint-linked user ban issued successfully.");
          void queryClient.invalidateQueries({ queryKey: queryKeys.governance.all });
        }}
      />

      <ConfirmModal
        open={Boolean(transitionTarget)}
        title={`Mark Complaint as ${transitionTarget?.nextStatus ?? ""}`}
        message={
          transitionTarget
            ? transitionTarget.nextStatus === "Resolved"
              ? `Mark the complaint for "${transitionTarget.complaint.propertyAddress}" as Resolved? Resolved complaints become final and strictly read-only.`
              : `Update the complaint for "${transitionTarget.complaint.propertyAddress}" to ${transitionTarget.nextStatus}?`
            : ""
        }
        confirmLabel={transitionTarget?.nextStatus ?? "Confirm"}
        variant={
          transitionTarget?.nextStatus === "Resolved"
            ? "success"
            : transitionTarget?.nextStatus === "Dismissed"
              ? "warning"
              : "primary"
        }
        busy={updatingStatus}
        onConfirm={handleConfirmTransition}
        onCancel={() => setTransitionTarget(null)}
      />
    </div>
  );
};
