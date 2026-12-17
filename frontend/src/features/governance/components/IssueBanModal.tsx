import React, { useEffect, useMemo, useState } from "react";
import { extractErrorMessage } from "../../../api/axiosClient";
import { StatusBadge } from "../../../components/StatusBadge";
import { usersApi } from "../../users/api";
import type { UserListItem } from "../../users/types";
import { governanceApi } from "../api";
import type { ComplaintItem } from "../types";

interface Props {
  open: boolean;
  preselectedUserId?: number | null;
  preselectedComplaint?: ComplaintItem | null;
  onClose: () => void;
  onBanned: () => void;
}

function getMinLocalDateTimeStr(): string {
  const future = new Date(Date.now() + 2 * 60_000);
  const y = future.getFullYear();
  const m = String(future.getMonth() + 1).padStart(2, "0");
  const d = String(future.getDate()).padStart(2, "0");
  const hh = String(future.getHours()).padStart(2, "0");
  const mm = String(future.getMinutes()).padStart(2, "0");
  return `${y}-${m}-${d}T${hh}:${mm}`;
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

export const IssueBanModal: React.FC<Props> = ({
  open,
  preselectedUserId,
  preselectedComplaint,
  onClose,
  onBanned,
}) => {
  const isLockedToComplaint = Boolean(preselectedComplaint);

  const [users, setUsers] = useState<UserListItem[]>([]);
  const [complaints, setComplaints] = useState<ComplaintItem[]>([]);
  const [loadingOptions, setLoadingOptions] = useState(false);

  const [userFilter, setUserFilter] = useState("");
  const [selectedUserId, setSelectedUserId] = useState<string>("");
  const [isPermanentBan, setIsPermanentBan] = useState(false);
  const [banEndAt, setBanEndAt] = useState("");
  const [complaintId, setComplaintId] = useState<string>("");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setError("");
    setUserFilter("");
    setIsPermanentBan(false);
    setBanEndAt("");
    setReason("");

    if (preselectedComplaint) {
      setComplaintId(String(preselectedComplaint.complaintId));
      const suggested =
        preselectedUserId ??
        (preselectedComplaint.filedBy === "Tenant"
          ? preselectedComplaint.landlordId
          : preselectedComplaint.tenantId);
      setSelectedUserId(String(suggested));

      setLoadingOptions(true);
      usersApi
        .getAllUsers({ page: 1, pageSize: 200 })
        .then((usersRes) => {
          const allowedIds = new Set([
            preselectedComplaint.tenantId,
            preselectedComplaint.landlordId,
          ]);
          setUsers(usersRes.items.filter((u) => allowedIds.has(u.userId)));
        })
        .catch((err) => {
          setError(extractErrorMessage(err, "Failed to load complaint party details."));
        })
        .finally(() => setLoadingOptions(false));
      return;
    }

    setComplaintId("");
    setSelectedUserId(preselectedUserId ? String(preselectedUserId) : "");

    setLoadingOptions(true);
    Promise.all([
      usersApi.getAllUsers({ page: 1, pageSize: 200 }),
      governanceApi.getAdminComplaints({ page: 1, pageSize: 100 }),
    ])
      .then(([usersRes, complaintsRes]) => {
        // Admins can never be banned
        const nonAdmins = usersRes.items.filter(
          (u) => u.role === "Tenant" || u.role === "Landlord"
        );
        setUsers(nonAdmins);
        // Resolved complaints are strictly Read-Only and excluded
        setComplaints(complaintsRes.items.filter((c) => c.status !== "Resolved"));
      })
      .catch((err) => {
        setError(extractErrorMessage(err, "Failed to load users or complaints."));
      })
      .finally(() => setLoadingOptions(false));
  }, [open, preselectedUserId, preselectedComplaint]);

  const lockedParties = useMemo(() => {
    if (!preselectedComplaint) return [];
    const complainantIsTenant = preselectedComplaint.filedBy === "Tenant";
    const accusedId = complainantIsTenant
      ? preselectedComplaint.landlordId
      : preselectedComplaint.tenantId;
    const complainantId = complainantIsTenant
      ? preselectedComplaint.tenantId
      : preselectedComplaint.landlordId;

    const findOrFallback = (
      id: number,
      fullName: string,
      role: "Tenant" | "Landlord",
      tag: "Against (Accused)" | "Complainant"
    ) => {
      const match = users.find((u) => u.userId === id);
      return {
        userId: id,
        fullName: match?.fullName ?? fullName,
        role,
        tag,
        priorPenaltyCount: match?.priorPenaltyCount ?? 0,
        isBanned: match?.isBanned ?? false,
      };
    };

    return [
      findOrFallback(
        accusedId,
        preselectedComplaint.againstName,
        preselectedComplaint.againstRole,
        "Against (Accused)"
      ),
      findOrFallback(
        complainantId,
        preselectedComplaint.filedByName,
        preselectedComplaint.filedBy,
        "Complainant"
      ),
    ];
  }, [preselectedComplaint, users]);

  const filteredUsers = useMemo(() => {
    return users.filter((u) =>
      matchesMultiToken(userFilter, [u.fullName, u.userName, u.email, u.role])
    );
  }, [users, userFilter]);

  const selectedUser = useMemo(() => {
    if (isLockedToComplaint) {
      return lockedParties.find((p) => String(p.userId) === selectedUserId) ?? null;
    }
    const found = users.find((u) => String(u.userId) === selectedUserId);
    return found
      ? {
          userId: found.userId,
          fullName: found.fullName,
          role: found.role,
          priorPenaltyCount: found.priorPenaltyCount,
          isBanned: found.isBanned,
        }
      : null;
  }, [isLockedToComplaint, lockedParties, users, selectedUserId]);

  const lacksPriorPenalty = Boolean(selectedUser && selectedUser.priorPenaltyCount < 1);
  const alreadyBanned = Boolean(selectedUser && selectedUser.isBanned);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!selectedUser) {
      setError("Please select a Tenant or Landlord account to ban.");
      return;
    }

    if (lacksPriorPenalty) {
      setError(
        "Requires at least 1 prior non-ban penalty before banning — issue a financial penalty first."
      );
      return;
    }

    if (alreadyBanned) {
      setError("This user already has an active ban.");
      return;
    }

    if (!isPermanentBan) {
      if (!banEndAt) {
        setError("Please select a future ban end date and time.");
        return;
      }
      const parsedEnd = new Date(banEndAt);
      if (Number.isNaN(parsedEnd.getTime()) || parsedEnd.getTime() <= Date.now()) {
        setError("Temporary ban expiration must be in the future.");
        return;
      }
    }

    const trimmedReason = reason.trim();
    if (trimmedReason.length < 3 || trimmedReason.length > 300) {
      setError("Ban reason must be between 3 and 300 characters.");
      return;
    }

    setSubmitting(true);
    try {
      await governanceApi.issueBan({
        userId: selectedUser.userId,
        isPermanentBan,
        banEndAt: isPermanentBan ? null : `${banEndAt}:00`,
        reason: trimmedReason,
        complaintId:
          isLockedToComplaint && preselectedComplaint
            ? preselectedComplaint.complaintId
            : complaintId
            ? Number(complaintId)
            : null,
      });
      onBanned();
      onClose();
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to issue ban."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="issue-ban-title"
      onClick={() => !submitting && onClose()}
    >
      <div className="modal-card modal-card-lg" onClick={(e) => e.stopPropagation()}>
        <h3 id="issue-ban-title">
          {isLockedToComplaint ? "Ban Complaint Participant" : "Issue User Ban"}
        </h3>
        <p className="subtitle" style={{ marginBottom: "1rem" }}>
          {isLockedToComplaint
            ? "Locked strictly to this complaint's Complainant and Respondent. Requires at least 1 prior non-ban penalty."
            : "Ban a Tenant or Landlord account temporarily or permanently. Every ban requires at least 1 prior non-ban penalty and is recorded in the Penalty ledger."}
        </p>

        {error && <div className="alert alert-error">{error}</div>}

        {loadingOptions ? (
          <p>Loading eligible accounts...</p>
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
                      const active = String(party.userId) === selectedUserId;
                      return (
                        <button
                          key={party.userId}
                          type="button"
                          className={`role-option ${active ? "active" : ""}`}
                          onClick={() => setSelectedUserId(String(party.userId))}
                          style={{ textAlign: "left", padding: "0.7rem 0.85rem" }}
                        >
                          <div style={{ fontWeight: 700 }}>{party.fullName}</div>
                          <div className="field-hint" style={{ marginTop: "0.15rem" }}>
                            {party.role} · {party.tag}
                          </div>
                          <div className="field-hint">
                            {party.isBanned
                              ? "Already Banned"
                              : `${party.priorPenaltyCount} prior ${
                                  party.priorPenaltyCount === 1 ? "penalty" : "penalties"
                                }`}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            ) : (
              <>
                <label>
                  Filter User (Name, Username, Email, or Role)
                  <input
                    type="text"
                    placeholder="Search by full name, username, email, or role..."
                    value={userFilter}
                    onChange={(e) => setUserFilter(e.target.value)}
                  />
                </label>

                <label>
                  Target User * (Admins cannot be banned)
                  <select
                    required
                    value={selectedUserId}
                    onChange={(e) => setSelectedUserId(e.target.value)}
                  >
                    <option value="">Select a Tenant or Landlord...</option>
                    {filteredUsers.map((u) => {
                      const ineligible = u.priorPenaltyCount < 1;
                      const statusNote = u.isBanned
                        ? "ALREADY BANNED"
                        : ineligible
                        ? "0 prior penalties — ineligible"
                        : `${u.priorPenaltyCount} prior ${
                            u.priorPenaltyCount === 1 ? "penalty" : "penalties"
                          }`;
                      return (
                        <option
                          key={u.userId}
                          value={u.userId}
                          disabled={ineligible || u.isBanned}
                        >
                          {u.fullName} (@{u.userName}) — [{u.role}] ({statusNote})
                        </option>
                      );
                    })}
                  </select>
                </label>
              </>
            )}

            {lacksPriorPenalty && (
              <div className="alert alert-warning" style={{ marginBottom: 0 }}>
                <strong>Ban Prerequisite Not Met:</strong>{" "}
                <strong>{selectedUser?.fullName}</strong> has <strong>0</strong> prior non-ban
                penalties. Requires at least 1 prior non-ban penalty before banning — issue a
                financial penalty first.
              </div>
            )}

            {alreadyBanned && (
              <div className="alert alert-error" style={{ marginBottom: 0 }}>
                <strong>{selectedUser?.fullName}</strong> already has an active ban.
              </div>
            )}

            <div className="role-toggle">
              <button
                type="button"
                className={`role-option ${!isPermanentBan ? "active" : ""}`}
                onClick={() => setIsPermanentBan(false)}
              >
                Temporary Ban (Auto-Expires)
              </button>
              <button
                type="button"
                className={`role-option ${isPermanentBan ? "active" : ""}`}
                onClick={() => {
                  setIsPermanentBan(true);
                  setBanEndAt("");
                }}
              >
                Permanent Ban
              </button>
            </div>

            {!isPermanentBan ? (
              <label>
                Ban Expires At (Local Date & Time) *
                <input
                  type="datetime-local"
                  required
                  min={getMinLocalDateTimeStr()}
                  value={banEndAt}
                  onChange={(e) => setBanEndAt(e.target.value)}
                />
                <span className="field-hint">
                  The account will be automatically restored once this time arrives.
                </span>
              </label>
            ) : (
              <div className="alert alert-error" style={{ marginBottom: 0 }}>
                <strong>Permanent Ban Selected:</strong> This user will remain blocked indefinitely
                until an Administrator manually lifts the ban.
              </div>
            )}

            {!isLockedToComplaint && (
              <label>
                Linked Complaint (Optional — Resolved complaints excluded)
                <select value={complaintId} onChange={(e) => setComplaintId(e.target.value)}>
                  <option value="">Direct Ban (No Complaint)</option>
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
              Mandatory Ban Reason * (3–300 characters)
              <textarea
                rows={3}
                required
                minLength={3}
                maxLength={300}
                placeholder="State the reason displayed to the banned user on login..."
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
                className="btn btn-danger"
                disabled={submitting || lacksPriorPenalty || alreadyBanned || !selectedUser}
              >
                {submitting
                  ? "Banning..."
                  : isPermanentBan
                  ? "Confirm Permanent Ban"
                  : "Confirm Temporary Ban"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
