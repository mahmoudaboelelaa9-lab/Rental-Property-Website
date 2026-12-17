import React, { useEffect, useState } from "react";
import { NavLink } from "react-router-dom";
import { extractErrorMessage } from "../../../api/axiosClient";
import { ConfirmDialog } from "../../../components/ConfirmDialog";
import { StatusBadge } from "../../../components/StatusBadge";
import { governanceApi } from "../api";
import { IssueBanModal } from "../components/IssueBanModal";
import type { BanRecord } from "../types";

export const AdminBansPage: React.FC = () => {
  const [bans, setBans] = useState<BanRecord[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const [scope, setScope] = useState<"active" | "history" | "all">("active");
  const [search, setSearch] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [issueOpen, setIssueOpen] = useState(false);

  const [liftTarget, setLiftTarget] = useState<BanRecord | null>(null);
  const [lifting, setLifting] = useState(false);

  const fetchBans = async (targetPage = page) => {
    setLoading(true);
    setError("");
    try {
      const activeOnly = scope === "active" ? true : scope === "history" ? false : undefined;
      const data = await governanceApi.getAdminBans({
        activeOnly,
        search: search.trim() || undefined,
        page: targetPage,
        pageSize,
      });
      setBans(data.items);
      setTotalCount(data.totalCount);
      setPage(data.page);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load user bans."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBans(1);
  }, [scope]);

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  const handleConfirmLift = async () => {
    if (!liftTarget) return;
    setLifting(true);
    setError("");
    setSuccess("");
    try {
      await governanceApi.liftBan(liftTarget.userId);
      setSuccess(`Ban lifted for ${liftTarget.userFullName}. Account access has been restored.`);
      setLiftTarget(null);
      await fetchBans(page);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to lift ban."));
      setLiftTarget(null);
    } finally {
      setLifting(false);
    }
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h2>User Bans Management</h2>
          <p className="subtitle">
            Enforce temporary or permanent bans on penalized Tenants and Landlords, or lift active
            bans early
          </p>
        </div>
        <button type="button" className="btn btn-danger" onClick={() => setIssueOpen(true)}>
          + Issue Ban
        </button>
      </div>

      <div className="subnav-links">
        <NavLink
          to="/admin/penalties"
          className={({ isActive }) => `subnav-link${isActive ? " active" : ""}`}
        >
          Penalties Ledger
        </NavLink>
        <NavLink
          to="/admin/bans"
          className={({ isActive }) => `subnav-link${isActive ? " active" : ""}`}
        >
          User Bans Management
        </NavLink>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <div className="card">
        <div className="tabs">
          <button
            type="button"
            className={`tab-btn ${scope === "active" ? "active" : ""}`}
            onClick={() => setScope("active")}
          >
            Active Bans
          </button>
          <button
            type="button"
            className={`tab-btn ${scope === "history" ? "active" : ""}`}
            onClick={() => setScope("history")}
          >
            Ban History (Lifted / Expired)
          </button>
          <button
            type="button"
            className={`tab-btn ${scope === "all" ? "active" : ""}`}
            onClick={() => setScope("all")}
          >
            All Bans
          </button>
        </div>

        <form
          className="toolbar"
          onSubmit={(e) => {
            e.preventDefault();
            fetchBans(1);
          }}
        >
          <input
            placeholder="Search by full name, username, email, or reason..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <button type="submit" className="btn btn-primary">
            Search
          </button>
          <button type="button" className="btn btn-outline" onClick={() => fetchBans(page)}>
            Refresh
          </button>
        </form>

        {loading ? (
          <p>Loading ban records...</p>
        ) : bans.length === 0 ? (
          <p className="subtitle" style={{ margin: 0 }}>
            {scope === "active"
              ? "There are currently no active user bans."
              : "No ban records match your search."}
          </p>
        ) : (
          <>
            <div className="table-wrap">
              <table>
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
                            ? `Expires: ${new Date(b.banEndAt).toLocaleString()}`
                            : "—"}
                        </div>
                        {b.banStartAt && (
                          <div className="field-hint">
                            Started: {new Date(b.banStartAt).toLocaleString()}
                          </div>
                        )}
                      </td>
                      <td>
                        <StatusBadge status={b.banStatus || "Active"} />
                        {b.banLiftedAt && (
                          <div className="field-hint" style={{ marginTop: "0.2rem" }}>
                            Lifted {new Date(b.banLiftedAt).toLocaleString()}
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
                        <div className="field-hint">{new Date(b.issuedAt).toLocaleString()}</div>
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

            <div
              className="action-row"
              style={{ justifyContent: "space-between", marginTop: "1rem" }}
            >
              <span className="field-hint">
                Showing page {page} of {totalPages} ({totalCount} total ban records)
              </span>
              <div className="action-row">
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={page <= 1}
                  onClick={() => fetchBans(page - 1)}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={page >= totalPages}
                  onClick={() => fetchBans(page + 1)}
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      <IssueBanModal
        open={issueOpen}
        onClose={() => setIssueOpen(false)}
        onBanned={() => {
          setSuccess("User ban issued successfully.");
          setScope("active");
          fetchBans(1);
        }}
      />

      <ConfirmDialog
        open={Boolean(liftTarget)}
        title="Lift User Ban Early"
        message={
          liftTarget
            ? `Lift the active ban on ${liftTarget.userFullName} and restore their account status to Active?`
            : ""
        }
        confirmLabel="Lift Ban"
        confirmVariant="success"
        busy={lifting}
        onConfirm={handleConfirmLift}
        onCancel={() => setLiftTarget(null)}
      />
    </div>
  );
};
