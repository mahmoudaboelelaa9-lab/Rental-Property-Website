import React, { useEffect, useState } from "react";
import { NavLink } from "react-router-dom";
import { extractErrorMessage } from "../../../api/axiosClient";
import { StatusBadge } from "../../../components/StatusBadge";
import { governanceApi } from "../api";
import { IssuePenaltyModal } from "../components/IssuePenaltyModal";
import type { PenaltyItem } from "../types";

export const AdminPenaltiesPage: React.FC = () => {
  const [penalties, setPenalties] = useState<PenaltyItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const [recipientRole, setRecipientRole] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [sourceFilter, setSourceFilter] = useState("");
  const [search, setSearch] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [issueOpen, setIssueOpen] = useState(false);

  const fetchPenalties = async (targetPage = page) => {
    setLoading(true);
    setError("");
    try {
      const data = await governanceApi.getAdminPenalties({
        recipientRole: recipientRole || undefined,
        type: typeFilter || undefined,
        source: sourceFilter || undefined,
        search: search.trim() || undefined,
        page: targetPage,
        pageSize,
      });
      setPenalties(data.items);
      setTotalCount(data.totalCount);
      setPage(data.page);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load penalties ledger."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPenalties(1);
  }, [recipientRole, typeFilter, sourceFilter]);

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h2>Penalties Management</h2>
          <p className="subtitle">
            Issue Direct or Complaint-linked penalties (Tenant Invoices vs. Landlord Expenses)
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setIssueOpen(true)}>
          + Issue Penalty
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
        <form
          className="toolbar"
          style={{ flexWrap: "wrap" }}
          onSubmit={(e) => {
            e.preventDefault();
            fetchPenalties(1);
          }}
        >
          <input
            placeholder="Search by recipient name, username, admin, or reason..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select value={recipientRole} onChange={(e) => setRecipientRole(e.target.value)}>
            <option value="">All Recipients</option>
            <option value="Tenant">Tenant</option>
            <option value="Landlord">Landlord</option>
          </select>
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
            <option value="">All Types</option>
            <option value="Addition">Addition</option>
            <option value="Deduction">Deduction</option>
            <option value="Ban">Ban</option>
          </select>
          <select value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value)}>
            <option value="">All Sources</option>
            <option value="Direct">Direct (No Complaint)</option>
            <option value="Complaint">Complaint-Linked</option>
          </select>
          <button type="submit" className="btn btn-primary">
            Filter
          </button>
          <button type="button" className="btn btn-outline" onClick={() => fetchPenalties(page)}>
            Refresh
          </button>
        </form>

        {loading ? (
          <p>Loading penalties...</p>
        ) : penalties.length === 0 ? (
          <p className="subtitle" style={{ margin: 0 }}>
            No penalties match your filter criteria.
          </p>
        ) : (
          <>
            <div className="table-wrap">
              <table>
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
                          <StatusBadge status={p.type} />
                        </div>
                      </td>
                      <td>
                        {p.type === "Ban" ? (
                          <div>
                            <strong>
                              {p.isPermanentBan
                                ? "Permanent Ban"
                                : p.banEndAt
                                ? `Until ${new Date(p.banEndAt).toLocaleString()}`
                                : "Temporary Ban"}
                            </strong>
                            {p.banStatus && (
                              <div style={{ marginTop: "0.2rem" }}>
                                <StatusBadge status={p.banStatus} />
                              </div>
                            )}
                          </div>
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
                            <strong>Landlord Expense:</strong> Logged under Penalty category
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
                        <div className="field-hint">{new Date(p.issuedAt).toLocaleString()}</div>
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
                Showing page {page} of {totalPages} ({totalCount} total penalties)
              </span>
              <div className="action-row">
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={page <= 1}
                  onClick={() => fetchPenalties(page - 1)}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={page >= totalPages}
                  onClick={() => fetchPenalties(page + 1)}
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      <IssuePenaltyModal
        open={issueOpen}
        onClose={() => setIssueOpen(false)}
        onCreated={() => {
          setSuccess("Penalty recorded successfully.");
          fetchPenalties(1);
        }}
      />
    </div>
  );
};
