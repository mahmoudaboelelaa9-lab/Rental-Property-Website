import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { extractErrorMessage } from "../../../api/axiosClient";
import { ConfirmDialog } from "../../../components/ConfirmDialog";
import { StatusBadge } from "../../../components/StatusBadge";
import { governanceApi } from "../api";
import { IssueBanModal } from "../components/IssueBanModal";
import { IssuePenaltyModal } from "../components/IssuePenaltyModal";
import type { ComplaintItem } from "../types";

export const AdminComplaintsQueuePage: React.FC = () => {
  const navigate = useNavigate();

  const [complaints, setComplaints] = useState<ComplaintItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const [statusFilter, setStatusFilter] = useState("");
  const [filedByFilter, setFiledByFilter] = useState("");
  const [districtFilter, setDistrictFilter] = useState("");
  const [search, setSearch] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [transitionTarget, setTransitionTarget] = useState<{
    complaint: ComplaintItem;
    nextStatus: "In Progress" | "Resolved" | "Dismissed";
  } | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const [penaltyComplaint, setPenaltyComplaint] = useState<ComplaintItem | null>(null);
  const [banComplaint, setBanComplaint] = useState<ComplaintItem | null>(null);

  const fetchComplaints = async (targetPage = page) => {
    setLoading(true);
    setError("");
    try {
      const data = await governanceApi.getAdminComplaints({
        status: statusFilter || undefined,
        filedBy: filedByFilter || undefined,
        district: districtFilter.trim() || undefined,
        search: search.trim() || undefined,
        page: targetPage,
        pageSize,
      });
      setComplaints(data.items);
      setTotalCount(data.totalCount);
      setPage(data.page);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load complaints queue."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchComplaints(1);
  }, [statusFilter, filedByFilter]);

  const kpis = useMemo(() => {
    const openCount = complaints.filter((c) => c.status === "Open").length;
    const inProgressCount = complaints.filter((c) => c.status === "In Progress").length;
    const closedCount = complaints.filter(
      (c) => c.status === "Resolved" || c.status === "Dismissed"
    ).length;
    return { openCount, inProgressCount, closedCount };
  }, [complaints]);

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  const handleConfirmTransition = async () => {
    if (!transitionTarget) return;
    setUpdatingStatus(true);
    setError("");
    setSuccess("");
    try {
      await governanceApi.updateComplaintStatus(
        transitionTarget.complaint.complaintId,
        transitionTarget.nextStatus
      );
      setSuccess(`Complaint marked as ${transitionTarget.nextStatus}.`);
      setTransitionTarget(null);
      await fetchComplaints(page);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to update complaint status."));
      setTransitionTarget(null);
    } finally {
      setUpdatingStatus(false);
    }
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h2>Complaints Queue</h2>
          <p className="subtitle">
            Investigate Tenant & Landlord complaints and take direct enforcement actions
          </p>
        </div>
      </div>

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

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <div className="card">
        <form
          className="toolbar"
          onSubmit={(e) => {
            e.preventDefault();
            fetchComplaints(1);
          }}
        >
          <input
            placeholder="Search description, address, name, or username..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <input
            placeholder="District..."
            value={districtFilter}
            onChange={(e) => setDistrictFilter(e.target.value)}
            style={{ maxWidth: 180 }}
          />
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All Statuses</option>
            <option value="Open">Open</option>
            <option value="In Progress">In Progress</option>
            <option value="Resolved">Resolved</option>
            <option value="Dismissed">Dismissed</option>
          </select>
          <select value={filedByFilter} onChange={(e) => setFiledByFilter(e.target.value)}>
            <option value="">Filed By (All)</option>
            <option value="Tenant">Tenant</option>
            <option value="Landlord">Landlord</option>
          </select>
          <button type="submit" className="btn btn-primary">
            Filter
          </button>
          <button type="button" className="btn btn-outline" onClick={() => fetchComplaints(page)}>
            Refresh
          </button>
        </form>

        {loading ? (
          <p>Loading complaints...</p>
        ) : complaints.length === 0 ? (
          <p className="subtitle" style={{ margin: 0 }}>
            No complaints match the selected filters.
          </p>
        ) : (
          <>
            <div className="table-wrap">
              <table>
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
                  {complaints.map((c) => {
                    const isResolved = c.status === "Resolved";
                    const isDismissed = c.status === "Dismissed";
                    return (
                      <tr key={c.complaintId}>
                        <td>
                          <strong>{c.propertyAddress}</strong>
                          <div className="field-hint">{c.district}</div>
                          <div className="field-hint">
                            Tenant: <strong>{c.tenantName}</strong>{" "}
                            {c.tenantUserName ? `(@${c.tenantUserName})` : ""}
                          </div>
                          <div className="field-hint">
                            Landlord: <strong>{c.landlordName}</strong>{" "}
                            {c.landlordUserName ? `(@${c.landlordUserName})` : ""}
                          </div>
                        </td>
                        <td style={{ maxWidth: 320 }}>
                          <div style={{ marginBottom: "0.3rem" }}>
                            <span className={`role-badge role-${c.filedBy.toLowerCase()}`}>
                              Filed by {c.filedBy}
                            </span>
                            {c.penaltyCount > 0 && (
                              <span className="field-hint" style={{ marginLeft: "0.45rem" }}>
                                · {c.penaltyCount}{" "}
                                {c.penaltyCount === 1 ? "penalty linked" : "penalties linked"}
                              </span>
                            )}
                          </div>
                          <div>{c.description}</div>
                        </td>
                        <td>
                          <StatusBadge status={c.status} />
                          <div className="field-hint" style={{ marginTop: "0.3rem" }}>
                            {c.adminName ? `Handler: ${c.adminName}` : "Unassigned"}
                          </div>
                        </td>
                        <td>
                          <div>{new Date(c.createdAt).toLocaleString()}</div>
                          {c.resolvedAt && (
                            <div className="field-hint">
                              Closed: {new Date(c.resolvedAt).toLocaleString()}
                            </div>
                          )}
                        </td>
                        <td>
                          {isResolved ? (
                            <span className="field-hint" style={{ fontWeight: 600 }}>
                              Resolved (Read-Only)
                            </span>
                          ) : (
                            <>
                              <div className="action-row" style={{ marginBottom: "0.4rem" }}>
                                {c.status === "Open" && (
                                  <button
                                    type="button"
                                    className="btn btn-outline btn-sm"
                                    onClick={() =>
                                      setTransitionTarget({
                                        complaint: c,
                                        nextStatus: "In Progress",
                                      })
                                    }
                                  >
                                    Start Investigation
                                  </button>
                                )}
                                {isDismissed && (
                                  <button
                                    type="button"
                                    className="btn btn-outline btn-sm"
                                    onClick={() =>
                                      setTransitionTarget({
                                        complaint: c,
                                        nextStatus: "In Progress",
                                      })
                                    }
                                  >
                                    Reopen (In Progress)
                                  </button>
                                )}
                                <button
                                  type="button"
                                  className="btn btn-success btn-sm"
                                  onClick={() =>
                                    setTransitionTarget({ complaint: c, nextStatus: "Resolved" })
                                  }
                                >
                                  Resolve
                                </button>
                                {!isDismissed && (
                                  <button
                                    type="button"
                                    className="btn btn-warning btn-sm"
                                    onClick={() =>
                                      setTransitionTarget({
                                        complaint: c,
                                        nextStatus: "Dismissed",
                                      })
                                    }
                                  >
                                    Dismiss
                                  </button>
                                )}
                              </div>

                              <div className="action-row">
                                <button
                                  type="button"
                                  className="btn btn-outline btn-sm"
                                  onClick={() => setPenaltyComplaint(c)}
                                >
                                  Impose Penalty
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-danger btn-sm"
                                  onClick={() => setBanComplaint(c)}
                                >
                                  Ban User
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-outline btn-sm"
                                  onClick={() =>
                                    navigate(
                                      `/admin/invoices?leaseId=${c.leaseId}&search=${encodeURIComponent(
                                        c.tenantUserName || c.tenantName
                                      )}&context=${encodeURIComponent(
                                        `${c.propertyAddress} — ${c.tenantName}`
                                      )}`
                                    )
                                  }
                                >
                                  Adjust Tenant Invoice
                                </button>
                              </div>
                            </>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div
              className="action-row"
              style={{ justifyContent: "space-between", marginTop: "1rem" }}
            >
              <span className="field-hint">
                Showing page {page} of {totalPages} ({totalCount} total complaints)
              </span>
              <div className="action-row">
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={page <= 1}
                  onClick={() => fetchComplaints(page - 1)}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={page >= totalPages}
                  onClick={() => fetchComplaints(page + 1)}
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      <IssuePenaltyModal
        open={Boolean(penaltyComplaint)}
        preselectedComplaint={penaltyComplaint}
        onClose={() => setPenaltyComplaint(null)}
        onCreated={() => {
          setSuccess("Complaint-linked financial penalty issued successfully.");
          fetchComplaints(page);
        }}
      />

      <IssueBanModal
        open={Boolean(banComplaint)}
        preselectedComplaint={banComplaint}
        onClose={() => setBanComplaint(null)}
        onBanned={() => {
          setSuccess("Complaint-linked user ban issued successfully.");
          fetchComplaints(page);
        }}
      />

      <ConfirmDialog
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
        confirmVariant={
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
