import React, { useEffect, useMemo, useState } from "react";
import { extractErrorMessage } from "../../../api/axiosClient";
import {
  blockInvalidNumericKeys,
  MAX_NUMERIC_VALUE,
  validateNumberRange,
} from "../../../utils/validation";
import { usersApi } from "../../users/api";
import type { UserListItem } from "../../users/types";
import { governanceApi } from "../api";
import type { ComplaintItem, TenantPenaltyTargets } from "../types";

interface Props {
  open: boolean;
  preselectedComplaint?: ComplaintItem | null;
  preselectedRecipientUserId?: number | null;
  onClose: () => void;
  onCreated: () => void;
}

export const IssuePenaltyModal: React.FC<Props> = ({
  open,
  preselectedComplaint,
  preselectedRecipientUserId,
  onClose,
  onCreated,
}) => {
  const [users, setUsers] = useState<UserListItem[]>([]);
  const [complaints, setComplaints] = useState<ComplaintItem[]>([]);
  const [loadingOptions, setLoadingOptions] = useState(false);

  const [mode, setMode] = useState<"Direct" | "Complaint">("Direct");
  const [selectedComplaintId, setSelectedComplaintId] = useState<string>("");
  const [recipientFilter, setRecipientFilter] = useState("");
  const [recipientUserId, setRecipientUserId] = useState<string>("");
  const [penaltyType, setPenaltyType] = useState<"Addition" | "Deduction">("Addition");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");

  const [tenantTargets, setTenantTargets] = useState<TenantPenaltyTargets | null>(null);
  const [loadingTargets, setLoadingTargets] = useState(false);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string>("");
  const [selectedLeaseId, setSelectedLeaseId] = useState<string>("");
  const [dueDays, setDueDays] = useState<string>("7");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setError("");
    setAmount("");
    setReason("");
    setRecipientFilter("");
    setSelectedInvoiceId("");
    setSelectedLeaseId("");
    setDueDays("7");
    setPenaltyType("Addition");
    setTenantTargets(null);

    if (preselectedComplaint) {
      setMode("Complaint");
      setSelectedComplaintId(String(preselectedComplaint.complaintId));
      const defaultTarget =
        preselectedRecipientUserId ??
        (preselectedComplaint.filedBy === "Tenant"
          ? preselectedComplaint.landlordId
          : preselectedComplaint.tenantId);
      setRecipientUserId(String(defaultTarget));
    } else {
      setMode("Direct");
      setSelectedComplaintId("");
      setRecipientUserId(preselectedRecipientUserId ? String(preselectedRecipientUserId) : "");
    }

    setLoadingOptions(true);
    Promise.all([
      usersApi.getAllUsers({ page: 1, pageSize: 200 }),
      governanceApi.getAdminComplaints({ page: 1, pageSize: 100 }),
    ])
      .then(([usersRes, complaintsRes]) => {
        const eligible = usersRes.items.filter((u) => u.role === "Tenant" || u.role === "Landlord");
        setUsers(eligible);
        setComplaints(complaintsRes.items);
      })
      .catch((err) => {
        setError(extractErrorMessage(err, "Failed to load users or complaints."));
      })
      .finally(() => setLoadingOptions(false));
  }, [open, preselectedComplaint, preselectedRecipientUserId]);

  const selectedUser = useMemo(
    () => users.find((u) => String(u.userId) === recipientUserId) ?? null,
    [users, recipientUserId]
  );

  const filteredUsers = useMemo(() => {
    const q = recipientFilter.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.fullName.toLowerCase().includes(q) ||
        u.userName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q)
    );
  }, [users, recipientFilter]);

  useEffect(() => {
    if (!open || !selectedUser || selectedUser.role !== "Tenant") {
      setTenantTargets(null);
      setSelectedInvoiceId("");
      setSelectedLeaseId("");
      return;
    }

    setLoadingTargets(true);
    governanceApi
      .getTenantPenaltyTargets(selectedUser.userId)
      .then((targets) => {
        setTenantTargets(targets);
        setSelectedInvoiceId("");
        setSelectedLeaseId(targets.leases.length > 0 ? String(targets.leases[0].leaseId) : "");
      })
      .catch(() => {
        setTenantTargets(null);
      })
      .finally(() => setLoadingTargets(false));
  }, [open, selectedUser?.userId, selectedUser?.role]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!recipientUserId || !selectedUser) {
      setError("Please select a Tenant or Landlord recipient.");
      return;
    }

    if (mode === "Complaint" && !selectedComplaintId) {
      setError("Please select a linked complaint or switch to Direct Penalty.");
      return;
    }

    const amtErr = validateNumberRange(amount, "Penalty amount", 0.01, MAX_NUMERIC_VALUE, {
      required: true,
    });
    if (amtErr) {
      setError(amtErr);
      return;
    }

    const trimmedReason = reason.trim();
    if (trimmedReason.length < 3 || trimmedReason.length > 300) {
      setError("Reason must be between 3 and 300 characters.");
      return;
    }

    if (selectedUser.role === "Tenant" && penaltyType === "Addition" && !selectedInvoiceId) {
      const dueErr = validateNumberRange(dueDays, "Due days", 0, 365, {
        required: true,
        integer: true,
      });
      if (dueErr) {
        setError(dueErr);
        return;
      }
    }

    setSubmitting(true);
    try {
      await governanceApi.createPenalty({
        complaintId: mode === "Complaint" && selectedComplaintId ? Number(selectedComplaintId) : null,
        recipientUserId: selectedUser.userId,
        type: penaltyType,
        amount: Number(amount),
        reason: trimmedReason,
        invoiceId:
          selectedUser.role === "Tenant" && selectedInvoiceId ? Number(selectedInvoiceId) : null,
        leaseId:
          selectedUser.role === "Tenant" && !selectedInvoiceId && penaltyType === "Addition" && selectedLeaseId
            ? Number(selectedLeaseId)
            : null,
        dueDays:
          selectedUser.role === "Tenant" && !selectedInvoiceId && penaltyType === "Addition"
            ? Number(dueDays)
            : 7,
      });
      onCreated();
      onClose();
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to issue penalty."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="issue-penalty-title"
      onClick={() => !submitting && onClose()}
    >
      <div className="modal-card modal-card-lg" onClick={(e) => e.stopPropagation()}>
        <h3 id="issue-penalty-title">Issue Financial Penalty</h3>
        <p className="subtitle" style={{ marginBottom: "1rem" }}>
          Impose a Direct or Complaint-linked financial penalty on a Tenant or Landlord.
        </p>

        {error && <div className="alert alert-error">{error}</div>}

        {loadingOptions ? (
          <p>Loading recipients and complaints...</p>
        ) : (
          <form onSubmit={handleSubmit} className="form" noValidate>
            <div className="role-toggle">
              <button
                type="button"
                className={`role-option ${mode === "Direct" ? "active" : ""}`}
                onClick={() => {
                  setMode("Direct");
                  setSelectedComplaintId("");
                }}
              >
                Direct Penalty (No Complaint)
              </button>
              <button
                type="button"
                className={`role-option ${mode === "Complaint" ? "active" : ""}`}
                onClick={() => setMode("Complaint")}
              >
                Complaint-Linked
              </button>
            </div>

            {mode === "Complaint" && (
              <label>
                Linked Complaint *
                <select
                  required
                  value={selectedComplaintId}
                  onChange={(e) => {
                    const cid = e.target.value;
                    setSelectedComplaintId(cid);
                    const found = complaints.find((c) => String(c.complaintId) === cid);
                    if (found && !recipientUserId) {
                      const suggested =
                        found.filedBy === "Tenant" ? found.landlordId : found.tenantId;
                      setRecipientUserId(String(suggested));
                    }
                  }}
                >
                  <option value="">Select a complaint...</option>
                  {complaints.map((c) => (
                    <option key={c.complaintId} value={c.complaintId}>
                      {c.propertyAddress} ({c.status}) — {c.filedBy}:{" "}
                      {c.description.length > 65 ? `${c.description.slice(0, 65)}...` : c.description}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <label>
              Filter Recipient (Tenant or Landlord)
              <input
                type="text"
                placeholder="Filter by name, email, or role..."
                value={recipientFilter}
                onChange={(e) => setRecipientFilter(e.target.value)}
              />
            </label>

            <label>
              Recipient * (Admins cannot be penalized)
              <select
                required
                value={recipientUserId}
                onChange={(e) => setRecipientUserId(e.target.value)}
              >
                <option value="">Select a Tenant or Landlord...</option>
                {filteredUsers.map((u) => (
                  <option key={u.userId} value={u.userId}>
                    {u.fullName} — [{u.role}] ({u.email}) · {u.priorPenaltyCount} prior{" "}
                    {u.priorPenaltyCount === 1 ? "penalty" : "penalties"}
                  </option>
                ))}
              </select>
            </label>

            <div className="role-toggle">
              <button
                type="button"
                className={`role-option ${penaltyType === "Addition" ? "active" : ""}`}
                onClick={() => setPenaltyType("Addition")}
              >
                Addition (Fine / Charge)
              </button>
              <button
                type="button"
                className={`role-option ${penaltyType === "Deduction" ? "active" : ""}`}
                onClick={() => setPenaltyType("Deduction")}
              >
                Deduction (Credit / Reduction)
              </button>
            </div>

            <label>
              Amount (EGP) *
              <input
                type="number"
                min={0.01}
                max={MAX_NUMERIC_VALUE}
                step="0.01"
                required
                placeholder="Enter amount (0.01 – 1,000,000)"
                value={amount}
                onKeyDown={(e) => blockInvalidNumericKeys(e, true)}
                onChange={(e) => setAmount(e.target.value)}
              />
            </label>

            {selectedUser?.role === "Landlord" && (
              <div className="alert alert-warning" style={{ marginBottom: 0 }}>
                <strong>Strict Accounting Separation:</strong> Landlord Addition penalties are
                automatically recorded as <strong>Landlord Expenses</strong> — never Invoices.
              </div>
            )}

            {selectedUser?.role === "Tenant" && (
              <div
                style={{
                  padding: "0.85rem",
                  borderRadius: "8px",
                  border: "1px solid var(--border-default)",
                  background: "var(--bg-subtle)",
                  display: "flex",
                  flexDirection: "column",
                  gap: "0.75rem",
                }}
              >
                <strong style={{ fontSize: "0.92rem" }}>Tenant Invoice Handling</strong>
                {loadingTargets ? (
                  <span className="field-hint">Loading tenant invoices & leases...</span>
                ) : (
                  <>
                    <label>
                      Apply to Existing Tenant Invoice (Optional)
                      <select
                        value={selectedInvoiceId}
                        onChange={(e) => setSelectedInvoiceId(e.target.value)}
                      >
                        <option value="">
                          {penaltyType === "Addition"
                            ? "Create new Penalty Adjustment invoice instead"
                            : "Record as standalone credit (no invoice link)"}
                        </option>
                        {(tenantTargets?.invoices ?? []).map((inv) => (
                          <option key={inv.invoiceId} value={inv.invoiceId}>
                            {inv.propertyAddress} — {inv.type} [{inv.status}] · Amount:{" "}
                            {inv.amountToPay.toLocaleString()} EGP (Balance:{" "}
                            {inv.balanceDue.toLocaleString()} EGP)
                          </option>
                        ))}
                      </select>
                    </label>

                    {penaltyType === "Addition" && !selectedInvoiceId && (
                      <div className="form-row">
                        <label>
                          Lease for New Penalty Invoice
                          <select
                            value={selectedLeaseId}
                            onChange={(e) => setSelectedLeaseId(e.target.value)}
                          >
                            {(tenantTargets?.leases ?? []).length === 0 ? (
                              <option value="">No leases found for this tenant</option>
                            ) : (
                              (tenantTargets?.leases ?? []).map((l) => (
                                <option key={l.leaseId} value={l.leaseId}>
                                  {l.propertyAddress} ({l.district}) [{l.status}]
                                </option>
                              ))
                            )}
                          </select>
                        </label>
                        <label>
                          Payment Due In (Days)
                          <input
                            type="number"
                            min={0}
                            max={365}
                            step="1"
                            value={dueDays}
                            onKeyDown={(e) => blockInvalidNumericKeys(e, false)}
                            onChange={(e) => setDueDays(e.target.value)}
                          />
                        </label>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            <label>
              Reason * (3–300 characters)
              <textarea
                rows={3}
                required
                minLength={3}
                maxLength={300}
                placeholder="Explain the policy breach or reason for this penalty..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </label>

            <div className="modal-actions">
              <button type="button" className="btn btn-outline" disabled={submitting} onClick={onClose}>
                Cancel
              </button>
              <button
                type="submit"
                className={penaltyType === "Addition" ? "btn btn-danger" : "btn btn-primary"}
                disabled={submitting}
              >
                {submitting ? "Issuing..." : `Issue ${penaltyType} Penalty`}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
