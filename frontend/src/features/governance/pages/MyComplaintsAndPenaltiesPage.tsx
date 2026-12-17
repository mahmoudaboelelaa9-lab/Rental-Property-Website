import React, { useEffect, useMemo, useState } from "react";
import { NavLink, useSearchParams } from "react-router-dom";
import { extractErrorMessage } from "../../../api/axiosClient";
import { StatusBadge } from "../../../components/StatusBadge";
import { governanceApi } from "../api";
import { FileComplaintModal } from "../components/FileComplaintModal";
import type { ComplaintItem, PenaltyItem } from "../types";

interface Props {
  role: "Tenant" | "Landlord";
  view: "complaints" | "penalties";
}

export const MyComplaintsAndPenaltiesPage: React.FC<Props> = ({ role, view }) => {
  const [searchParams] = useSearchParams();
  const preselectedLeaseParam = searchParams.get("leaseId");
  const preselectedLeaseId = preselectedLeaseParam ? Number(preselectedLeaseParam) : undefined;

  const [complaints, setComplaints] = useState<ComplaintItem[]>([]);
  const [penalties, setPenalties] = useState<PenaltyItem[]>([]);
  const [complaintTab, setComplaintTab] = useState<"FiledByMe" | "FiledAgainstMe">("FiledByMe");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [modalOpen, setModalOpen] = useState(Boolean(preselectedLeaseId && view === "complaints"));

  const basePrefix = role === "Tenant" ? "/tenant" : "/landlord";

  const loadData = async () => {
    setLoading(true);
    setError("");
    try {
      if (view === "complaints") {
        const data = await governanceApi.getMyComplaints();
        setComplaints(data);
      } else {
        const data = await governanceApi.getMyPenalties();
        setPenalties(data);
      }
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load governance records."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [view]);

  const filedByMe = useMemo(
    () =>
      complaints.filter(
        (c) => (c.direction ?? (c.filedBy === role ? "FiledByMe" : "FiledAgainstMe")) === "FiledByMe"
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

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h2>{view === "complaints" ? "My Complaints" : "My Penalties & Account Notices"}</h2>
          <p className="subtitle">
            {view === "complaints"
              ? "Review complaints you filed and complaints filed against you across your leases"
              : "Review financial adjustments, penalties, and account notices issued by administrators"}
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
          + File New Complaint
        </button>
      </div>

      <div className="subnav-links">
        <NavLink
          to={`${basePrefix}/complaints`}
          className={({ isActive }) => `subnav-link${isActive ? " active" : ""}`}
        >
          My Complaints
        </NavLink>
        <NavLink
          to={`${basePrefix}/penalties`}
          className={({ isActive }) => `subnav-link${isActive ? " active" : ""}`}
        >
          My Penalties
        </NavLink>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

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

        {loading ? (
          <p>Loading records...</p>
        ) : view === "complaints" ? (
          activeComplaints.length === 0 ? (
            <p className="subtitle" style={{ margin: 0 }}>
              {complaintTab === "FiledByMe"
                ? 'You have not filed any complaints yet. Use "+ File New Complaint" if you need administrator assistance on a lease.'
                : "No complaints have been filed against you across your leases."}
            </p>
          ) : (
            <div className="table-wrap">
              <table>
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
                          <div>Filed: {new Date(c.createdAt).toLocaleString()}</div>
                          {c.resolvedAt && (
                            <div className="field-hint">
                              Closed: {new Date(c.resolvedAt).toLocaleString()}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        ) : penalties.length === 0 ? (
          <p className="subtitle" style={{ margin: 0 }}>
            You have no penalties or ban records on your account.
          </p>
        ) : (
          <div className="table-wrap">
            <table>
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
                    <td>{new Date(p.issuedAt).toLocaleString()}</td>
                    <td>
                      <StatusBadge status={p.source} />
                    </td>
                    <td>
                      <StatusBadge status={p.type} />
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
                            <div style={{ marginTop: "0.25rem" }}>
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
                    <td style={{ maxWidth: 280 }}>{p.reason || "—"}</td>
                    <td>
                      {p.invoiceSummary && <div>{p.invoiceSummary}</div>}
                      {p.expenseId && (
                        <div className="field-hint">Recorded under Landlord Expenses</div>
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
        )}
      </div>

      <FileComplaintModal
        open={modalOpen}
        preselectedLeaseId={preselectedLeaseId}
        onClose={() => setModalOpen(false)}
        onCreated={() => {
          setSuccess("Complaint submitted successfully. An administrator will review it shortly.");
          setComplaintTab("FiledByMe");
          if (view === "complaints") {
            loadData();
          }
        }}
      />
    </div>
  );
};
