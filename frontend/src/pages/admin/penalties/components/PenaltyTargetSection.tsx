import React from "react";
import { StatusBadge } from "../../../../components/StatusBadge";
import type { UserListItem } from "../../../../types/dtos/UserDtos";
import type { ComplaintItem } from "../../../../types/dtos/GovernanceDtos";

export interface LockedPenaltyParty {
  userId: number;
  fullName: string;
  userName: string;
  role: "Tenant" | "Landlord";
  tag: "Against (Accused)" | "Complainant";
}

interface PenaltyTargetSectionProps {
  preselectedComplaint?: ComplaintItem | null;
  lockedParties: readonly LockedPenaltyParty[];
  mode: "Direct" | "Complaint";
  onModeChange: (mode: "Direct" | "Complaint") => void;
  selectedComplaintId: string;
  onComplaintChange: (complaintId: string) => void;
  complaints: readonly ComplaintItem[];
  recipientFilter: string;
  onRecipientFilterChange: (value: string) => void;
  filteredUsers: readonly UserListItem[];
  recipientUserId: string;
  onRecipientChange: (userId: string) => void;
}

export const PenaltyTargetSection: React.FC<PenaltyTargetSectionProps> = ({
  preselectedComplaint,
  lockedParties,
  mode,
  onModeChange,
  selectedComplaintId,
  onComplaintChange,
  complaints,
  recipientFilter,
  onRecipientFilterChange,
  filteredUsers,
  recipientUserId,
  onRecipientChange,
}) => {
  if (preselectedComplaint) {
    return (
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
            <strong>{preselectedComplaint.againstName}</strong> ({preselectedComplaint.againstRole})
          </div>
          <div style={{ fontSize: "0.88rem" }}>{preselectedComplaint.description}</div>
        </div>

        <div>
          <span style={{ display: "block", marginBottom: "0.35rem", fontWeight: 600 }}>
            Select Target Party (Strictly Locked to This Complaint) *
          </span>
          <div className="role-toggle">
            {lockedParties.map((party) => {
              const active = String(party.userId) === recipientUserId;
              return (
                <button
                  key={party.userId}
                  type="button"
                  className={`role-option ${active ? "active" : ""}`}
                  onClick={() => onRecipientChange(String(party.userId))}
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
    );
  }

  return (
    <>
      <div className="role-toggle">
        <button
          type="button"
          className={`role-option ${mode === "Direct" ? "active" : ""}`}
          onClick={() => {
            onModeChange("Direct");
            onComplaintChange("");
          }}
        >
          Direct Penalty (No Complaint)
        </button>
        <button
          type="button"
          className={`role-option ${mode === "Complaint" ? "active" : ""}`}
          onClick={() => onModeChange("Complaint")}
        >
          Complaint-Linked
        </button>
      </div>

      {mode === "Complaint" && (
        <label htmlFor="penalty-complaint-select">
          Linked Complaint * (Resolved complaints are read-only and excluded)
          <select
            id="penalty-complaint-select"
            required
            value={selectedComplaintId}
            onChange={(e) => {
              const cid = e.target.value;
              onComplaintChange(cid);
              const found = complaints.find((c) => String(c.complaintId) === cid);
              if (found) {
                const suggested = found.filedBy === "Tenant" ? found.landlordId : found.tenantId;
                onRecipientChange(String(suggested));
              }
            }}
          >
            <option value="">Select an open/active complaint...</option>
            {complaints.map((c) => (
              <option key={c.complaintId} value={c.complaintId}>
                {c.propertyAddress} ({c.status}) — {c.filedByName} vs. {c.againstName}:{" "}
                {c.description.length > 55 ? `${c.description.slice(0, 55)}...` : c.description}
              </option>
            ))}
          </select>
        </label>
      )}

      <label htmlFor="penalty-recipient-filter">
        Filter Recipient (Name, Username, Email, or Role)
        <input
          id="penalty-recipient-filter"
          type="text"
          placeholder="Filter by full name, username, email, or role..."
          value={recipientFilter}
          onChange={(e) => onRecipientFilterChange(e.target.value)}
        />
      </label>

      <label htmlFor="penalty-recipient-select">
        Recipient * (Admins cannot be penalized)
        <select
          id="penalty-recipient-select"
          required
          value={recipientUserId}
          onChange={(e) => onRecipientChange(e.target.value)}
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
  );
};
