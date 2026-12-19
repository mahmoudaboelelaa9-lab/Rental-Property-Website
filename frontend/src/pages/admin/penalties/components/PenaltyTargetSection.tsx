import React from "react";
import { StatusBadge } from "../../../../components/StatusBadge";
import type { UserListItem } from "../../../../types/dtos/UserDtos";
import type { ComplaintItem } from "../../../../types/dtos/GovernanceDtos";

export interface LockedAccusedParty {
  userId: number;
  fullName: string;
  userName: string;
  role: "Tenant" | "Landlord";
}

interface PenaltyTargetSectionProps {
  preselectedComplaint?: ComplaintItem | null;
  lockedAccused: LockedAccusedParty | null;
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
  hasMoreUsers?: boolean;
  isLoadingMoreUsers?: boolean;
  isSearchingUsers?: boolean;
  onLoadMoreUsers?: () => void;
}

const LockedRecipientCard: React.FC<{ party: LockedAccusedParty }> = ({ party }) => (
  <div>
    <span style={{ display: "block", marginBottom: "0.35rem", fontWeight: 600 }}>
      Recipient * (Locked to Complaint Accused Party)
    </span>
    <div
      data-testid="penalty-locked-recipient"
      style={{
        padding: "0.75rem 0.9rem",
        borderRadius: "8px",
        border: "1px solid var(--border-default)",
        background: "var(--bg-subtle)",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        gap: "0.5rem",
        flexWrap: "wrap",
      }}
    >
      <div>
        <div style={{ fontWeight: 700 }}>
          {party.fullName}
          {party.userName ? ` (@${party.userName})` : ""}
        </div>
        <div className="field-hint" style={{ marginTop: "0.15rem" }}>
          {party.role} · Filed Against (Locked)
        </div>
      </div>
      <StatusBadge status="Filed Against" />
    </div>
  </div>
);

export const PenaltyTargetSection: React.FC<PenaltyTargetSectionProps> = ({
  preselectedComplaint,
  lockedAccused,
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
  hasMoreUsers = false,
  isLoadingMoreUsers = false,
  isSearchingUsers = false,
  onLoadMoreUsers,
}) => {
  if (preselectedComplaint && lockedAccused) {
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

        <LockedRecipientCard party={lockedAccused} />
      </>
    );
  }

  return (
    <>
      <div className="role-toggle">
        <button
          type="button"
          className={`role-option ${mode === "Direct" ? "active" : ""}`}
          onClick={() => onModeChange("Direct")}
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

      {mode === "Complaint" ? (
        <>
          <label htmlFor="penalty-complaint-select">
            Linked Complaint * (Resolved complaints are read-only and excluded)
            <select
              id="penalty-complaint-select"
              required
              value={selectedComplaintId}
              onChange={(e) => onComplaintChange(e.target.value)}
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

          {lockedAccused ? (
            <LockedRecipientCard party={lockedAccused} />
          ) : (
            <label htmlFor="penalty-recipient-locked">
              Recipient * (Locked to Complaint Accused Party)
              <input
                id="penalty-recipient-locked"
                type="text"
                disabled
                readOnly
                value=""
                placeholder="Select a complaint first"
              />
            </label>
          )}
        </>
      ) : (
        <>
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
            {(isSearchingUsers || hasMoreUsers) && (
              <div
                className="field-hint"
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: "0.5rem",
                  flexWrap: "wrap",
                  marginTop: "0.25rem",
                }}
              >
                <span>
                  {isSearchingUsers
                    ? "Searching accounts..."
                    : `Showing ${filteredUsers.length} eligible accounts — refine search or load more.`}
                </span>
                {hasMoreUsers && onLoadMoreUsers && (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    disabled={isLoadingMoreUsers}
                    onClick={onLoadMoreUsers}
                  >
                    {isLoadingMoreUsers ? "Loading..." : "Load More Accounts"}
                  </button>
                )}
              </div>
            )}
          </label>
        </>
      )}
    </>
  );
};
