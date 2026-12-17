import React, { useEffect, useMemo, useState } from "react";
import { extractErrorMessage } from "../../../api/axiosClient";
import { StatusBadge } from "../../../components/StatusBadge";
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

interface LockedPartyOption {
  userId: number;
  fullName: string;
  userName: string;
  role: "Tenant" | "Landlord";
  tag: "Against (Accused)" | "Complainant";
}

function matchesMultiToken(query: string, fields: Array<string | null | undefined>): boolean {
  const tokens = query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  if (tokens.length === 0) return true;
  const haystack = fields.filter(Boolean).join(" ").toLowerCase();
  return tokens.every((t) => haystack.includes(t));
}

export const IssuePenaltyModal: React.FC<Props> = ({
  open,
  preselectedComplaint,
  preselectedRecipientUserId,
  onClose,
  onCreated,
}) => {
  const isLockedToComplaint = Boolean(preselectedComplaint);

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

  // Fix 5B: Explicit Tenant-only toggle for applying/converting penalty to an Invoice
  const [applyToInvoice, setApplyToInvoice] = useState(false);
  const [tenantTargets, setTenantTargets] = useState<TenantPenaltyTargets | null>(null);
  const [loadingTargets, setLoadingTargets] = useState(false);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string>("");
  const [selectedLeaseId, setSelectedLeaseId] = useState<string>("");
  const [dueDays, setDueDays] = useState<string>("7");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const lockedParties = useMemo<LockedPartyOption[]>(() => {
    if (!preselectedComplaint) return [];
    const complainantIsTenant = preselectedComplaint.filedBy === "Tenant";
    const accused: LockedPartyOption = complainantIsTenant
      ? {
          userId: preselectedComplaint.landlordId,
          fullName: preselectedComplaint.landlordName,
          userName: preselectedComplaint.landlordUserName,
          role: "Landlord",
          tag: "Against (Accused)",
        }
      : {
          userId: preselectedComplaint.tenantId,
          fullName: preselectedComplaint.tenantName,
          userName: preselectedComplaint.tenantUserName,
          role: "Tenant",
          tag: "Against (Accused)",
        };
    const complainant: LockedPartyOption = complainantIsTenant
      ? {
          userId: preselectedComplaint.tenantId,
          fullName: preselectedComplaint.tenantName,
          userName: preselectedComplaint.tenantUserName,
          role: "Tenant",
          tag: "Complainant",
        }
      : {
          userId: preselectedComplaint.landlordId,
          fullName: preselectedComplaint.landlordName,
          userName: preselectedComplaint.landlordUserName,
          role: "Landlord",
          tag: "Complainant",
        };
    return [accused, complainant];
  }, [preselectedComplaint]);

  useEffect(() => {
    if (!open) return;
    setError("");
    setAmount("");
    setReason("");
    setRecipientFilter("");
    setApplyToInvoice(false);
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
      setLoadingOptions(false);
      return;
    }

    setMode("Direct");
    setSelectedComplaintId("");
    setRecipientUserId(preselectedRecipientUserId ? String(preselectedRecipientUserId) : "");

    setLoadingOptions(true);
    Promise.all([
      usersApi.getAllUsers({ page: 1, pageSize: 200 }),
      governanceApi.getAdminComplaints({ page: 1, pageSize: 100 }),
    ])
      .then(([usersRes, complaintsRes]) => {
        const eligible = usersRes.items.filter((u) => u.role === "Tenant" || u.role === "Landlord");
        setUsers(eligible);
        // Resolved complaints are strictly Read-Only and cannot have new penalties attached
        setComplaints(complaintsRes.items.filter((c) => c.status !== "Resolved"));
      })
      .catch((err) => {
        setError(extractErrorMessage(err, "Failed to load users or complaints."));
      })
      .finally(() => setLoadingOptions(false));
  }, [open, preselectedComplaint, preselectedRecipientUserId]);

  const selectedParty = useMemo<{
    userId: number;
    fullName: string;
    role: "Tenant" | "Landlord";
  } | null>(() => {
    if (isLockedToComplaint) {
      const party = lockedParties.find((p) => String(p.userId) === recipientUserId);
      return party ? { userId: party.userId, fullName: party.fullName, role: party.role } : null;
    }
    const found = users.find((u) => String(u.userId) === recipientUserId);
    if (!found || (found.role !== "Tenant" && found.role !== "Landlord")) return null;
    return { userId: found.userId, fullName: found.fullName, role: found.role };
  }, [isLockedToComplaint, lockedParties, users, recipientUserId]);

  const filteredUsers = useMemo(() => {
    return users.filter((u) =>
      matchesMultiToken(recipientFilter, [u.fullName, u.userName, u.email, u.role])
    );
  }, [users, recipientFilter]);

  // Reset invoice toggle when switching recipient role
  useEffect(() => {
    if (!open) return;
    if (!selectedParty || selectedParty.role !== "Tenant") {
      setApplyToInvoice(false);
      setTenantTargets(null);
      setSelectedInvoiceId("");
      setSelectedLeaseId("");
    }
  }, [open, selectedParty?.userId, selectedParty?.role]);

  // Fetch Tenant invoices/leases ONLY when recipient is Tenant AND applyToInvoice is enabled
  useEffect(() => {
    if (!open || !selectedParty || selectedParty.role !== "Tenant" || !applyToInvoice) {
      return;
    }

    setLoadingTargets(true);
    governanceApi
      .getTenantPenaltyTargets(selectedParty.userId)
      .then((targets) => {
        setTenantTargets(targets);
        setSelectedInvoiceId("");
        if (
          preselectedComplaint &&
          targets.leases.some((l) => l.leaseId === preselectedComplaint.leaseId)
        ) {
          setSelectedLeaseId(String(preselectedComplaint.leaseId));
        } else {
          setSelectedLeaseId(targets.leases.length > 0 ? String(targets.leases[0].leaseId) : "");
        }
      })
      .catch(() => {
        setTenantTargets(null);
      })
      .finally(() => setLoadingTargets(false));
  }, [open, selectedParty?.userId, selectedParty?.role, applyToInvoice, preselectedComplaint]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!recipientUserId || !selectedParty) {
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

    const isTenantWithInvoice = selectedParty.role === "Tenant" && applyToInvoice;
    if (isTenantWithInvoice) {
      if (penaltyType === "Deduction" && !selectedInvoiceId) {
        setError("Please select an existing tenant invoice to apply this deduction.");
        return;
      }

      if (penaltyType === "Addition" && !selectedInvoiceId) {
        const dueErr = validateNumberRange(dueDays, "Due days", 0, 365, {
          required: true,
          integer: true,
        });
        if (dueErr) {
          setError(dueErr);
          return;
        }
      }
    }

    setSubmitting(true);
    try {
      await governanceApi.createPenalty({
        complaintId:
          isLockedToComplaint && preselectedComplaint
            ? preselectedComplaint.complaintId
            : mode === "Complaint" && selectedComplaintId
            ? Number(selectedComplaintId)
            : null,
        recipientUserId: selectedParty.userId,
        type: penaltyType,
        amount: Number(amount),
        reason: trimmedReason,
        applyToInvoice: isTenantWithInvoice,
        invoiceId: isTenantWithInvoice && selectedInvoiceId ? Number(selectedInvoiceId) : null,
        leaseId:
          isTenantWithInvoice &&
          !selectedInvoiceId &&
          penaltyType === "Addition" &&
          selectedLeaseId
            ? Number(selectedLeaseId)
            : null,
        dueDays:
          isTenantWithInvoice && !selectedInvoiceId && penaltyType === "Addition"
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
        <h3 id="issue-penalty-title">
          {isLockedToComplaint ? "Impose Complaint Penalty" : "Issue Financial Penalty"}
        </h3>
        <p className="subtitle" style={{ marginBottom: "1rem" }}>
          {isLockedToComplaint
            ? "Locked to this complaint's lease participants (Complainant & Respondent)."
            : "Impose a Direct or Complaint-linked financial penalty on a Tenant or Landlord."}
        </p>

        {error && <div className="alert alert-error">{error}</div>}

        {loadingOptions ? (
          <p>Loading recipients and complaints...</p>
        ) : (
          <form onSubmit={handleSubmit} className="form" noValidate>
            {isLockedToComplaint && preselectedComplaint ? (
              <>
                <div
                  style={{
                    padding: "0.85rem 1rem",
                    borderRadius: "8px",
                    border: "1px solid var(--border-default)",
                    background: "var(--bg-subtle)",
                    display: "flex",
                    flexDirection: "column",
                    gap: "0.35rem",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: "0.5rem",
                      flexWrap: "wrap",
                    }}
                  >
                    <strong>
                      {preselectedComplaint.propertyAddress} ({preselectedComplaint.district})
                    </strong>
                    <StatusBadge status={preselectedComplaint.status} />
                  </div>
                  <div className="field-hint">
                    Filed by <strong>{preselectedComplaint.filedByName}</strong> (
                    {preselectedComplaint.filedBy}) against{" "}
                    <strong>{preselectedComplaint.againstName}</strong> (
                    {preselectedComplaint.againstRole})
                  </div>
                  <div style={{ fontSize: "0.88rem" }}>{preselectedComplaint.description}</div>
                </div>

                <div>
                  <label style={{ marginBottom: "0.35rem" }}>
                    Select Target Party (Strictly Locked to This Complaint) *
                  </label>
                  <div className="role-toggle">
                    {lockedParties.map((party) => {
                      const active = String(party.userId) === recipientUserId;
                      return (
                        <button
                          key={party.userId}
                          type="button"
                          className={`role-option ${active ? "active" : ""}`}
                          onClick={() => setRecipientUserId(String(party.userId))}
                          style={{ textAlign: "left", padding: "0.7rem 0.85rem" }}
                        >
                          <div style={{ fontWeight: 700 }}>{party.fullName}</div>
                          <div className="field-hint" style={{ marginTop: "0.15rem" }}>
                            {party.role} · {party.tag}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            ) : (
              <>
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
                    Linked Complaint * (Resolved complaints are read-only and excluded)
                    <select
                      required
                      value={selectedComplaintId}
                      onChange={(e) => {
                        const cid = e.target.value;
                        setSelectedComplaintId(cid);
                        const found = complaints.find((c) => String(c.complaintId) === cid);
                        if (found) {
                          const suggested =
                            found.filedBy === "Tenant" ? found.landlordId : found.tenantId;
                          setRecipientUserId(String(suggested));
                        }
                      }}
                    >
                      <option value="">Select an open/active complaint...</option>
                      {complaints.map((c) => (
                        <option key={c.complaintId} value={c.complaintId}>
                          {c.propertyAddress} ({c.status}) — {c.filedByName} vs. {c.againstName}:{" "}
                          {c.description.length > 55
                            ? `${c.description.slice(0, 55)}...`
                            : c.description}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                <label>
                  Filter Recipient (Name, Username, Email, or Role)
                  <input
                    type="text"
                    placeholder="Filter by full name, username, email, or role..."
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
                        {u.fullName} (@{u.userName}) — [{u.role}] · {u.priorPenaltyCount} prior{" "}
                        {u.priorPenaltyCount === 1 ? "penalty" : "penalties"}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            )}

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

            {selectedParty?.role === "Landlord" && (
              <div className="alert alert-warning" style={{ marginBottom: 0 }}>
                <strong>Strict Accounting Separation:</strong> Landlord Addition penalties are
                automatically recorded as <strong>Landlord Expenses</strong> — never Invoices.
              </div>
            )}

            {selectedParty?.role === "Tenant" && (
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
                <label className="checkbox-item" style={{ fontWeight: 600 }}>
                  <input
                    type="checkbox"
                    checked={applyToInvoice}
                    onChange={(e) => {
                      setApplyToInvoice(e.target.checked);
                      if (!e.target.checked) {
                        setSelectedInvoiceId("");
                      }
                    }}
                  />
                  <span>Apply / Convert Penalty to Tenant Invoice?</span>
                </label>

                {!applyToInvoice ? (
                  <span className="field-hint">
                    Off: Records this penalty in the Penalty ledger only without modifying or
                    creating any Tenant Invoice.
                  </span>
                ) : loadingTargets ? (
                  <span className="field-hint">Loading tenant invoices & leases...</span>
                ) : (
                  <>
                    <label>
                      {penaltyType === "Deduction"
                        ? "Select Existing Tenant Invoice to Decrease *"
                        : "Apply to Existing Tenant Invoice (or Create New Penalty Invoice)"}
                      <select
                        required={penaltyType === "Deduction"}
                        value={selectedInvoiceId}
                        onChange={(e) => setSelectedInvoiceId(e.target.value)}
                      >
                        <option value="">
                          {penaltyType === "Addition"
                            ? "Create new Penalty Adjustment invoice"
                            : "Select an invoice to decrease..."}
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
              <button
                type="button"
                className="btn btn-outline"
                disabled={submitting}
                onClick={onClose}
              >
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
