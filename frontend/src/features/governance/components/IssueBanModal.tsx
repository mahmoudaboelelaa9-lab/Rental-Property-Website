import React, { useEffect, useMemo, useState } from "react";
import { extractErrorMessage } from "../../../api/axiosClient";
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

export const IssueBanModal: React.FC<Props> = ({
  open,
  preselectedUserId,
  preselectedComplaint,
  onClose,
  onBanned,
}) => {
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
    } else {
      setComplaintId("");
      setSelectedUserId(preselectedUserId ? String(preselectedUserId) : "");
    }

    setLoadingOptions(true);
    Promise.all([
      usersApi.getAllUsers({ page: 1, pageSize: 200 }),
      governanceApi.getAdminComplaints({ page: 1, pageSize: 100 }),
    ])
      .then(([usersRes, complaintsRes]) => {
        // Admins can never be banned
        const nonAdmins = usersRes.items.filter((u) => u.role === "Tenant" || u.role === "Landlord");
        setUsers(nonAdmins);
        setComplaints(complaintsRes.items);
      })
      .catch((err) => {
        setError(extractErrorMessage(err, "Failed to load users or complaints."));
      })
      .finally(() => setLoadingOptions(false));
  }, [open, preselectedUserId, preselectedComplaint]);

  const filteredUsers = useMemo(() => {
    const q = userFilter.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.fullName.toLowerCase().includes(q) ||
        u.userName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q)
    );
  }, [users, userFilter]);

  const selectedUser = useMemo(
    () => users.find((u) => String(u.userId) === selectedUserId) ?? null,
    [users, selectedUserId]
  );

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
        complaintId: complaintId ? Number(complaintId) : null,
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
        <h3 id="issue-ban-title">Issue User Ban</h3>
        <p className="subtitle" style={{ marginBottom: "1rem" }}>
          Ban a Tenant or Landlord account temporarily or permanently. Every ban requires at least 1
          prior non-ban penalty and is recorded in the Penalty ledger.
        </p>

        {error && <div className="alert alert-error">{error}</div>}

        {loadingOptions ? (
          <p>Loading eligible accounts...</p>
        ) : (
          <form onSubmit={handleSubmit} className="form" noValidate>
            <label>
              Filter User (Tenants & Landlords)
              <input
                type="text"
                placeholder="Search by name, username, email, or role..."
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
                    : `${u.priorPenaltyCount} prior ${u.priorPenaltyCount === 1 ? "penalty" : "penalties"}`;
                  return (
                    <option
                      key={u.userId}
                      value={u.userId}
                      disabled={ineligible || u.isBanned}
                    >
                      {u.fullName} — [{u.role}] ({statusNote})
                    </option>
                  );
                })}
              </select>
            </label>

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

            <label>
              Linked Complaint (Optional — leave blank for Direct Ban)
              <select value={complaintId} onChange={(e) => setComplaintId(e.target.value)}>
                <option value="">Direct Ban (No Complaint)</option>
                {complaints.map((c) => (
                  <option key={c.complaintId} value={c.complaintId}>
                    {c.propertyAddress} ({c.status}) — {c.filedBy}:{" "}
                    {c.description.length > 65 ? `${c.description.slice(0, 65)}...` : c.description}
                  </option>
                ))}
              </select>
            </label>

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
              <button type="button" className="btn btn-outline" disabled={submitting} onClick={onClose}>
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
