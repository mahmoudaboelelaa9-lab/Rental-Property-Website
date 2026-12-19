import React from "react";
import { StatusBadge } from "../../../../components/StatusBadge";
import type { UserListItem } from "../../../../types/dtos/UserDtos";
import type { ComplaintItem } from "../../../../types/dtos/GovernanceDtos";

export interface LockedBanParty {
  userId: number;
  fullName: string;
  role: "Tenant" | "Landlord";
  tag: "Against (Accused)" | "Complainant";
  priorPenaltyCount: number;
  isBanned: boolean;
}

interface BanTargetSelectorProps {
  preselectedComplaint?: ComplaintItem | null;
  lockedParties: readonly LockedBanParty[];
  userFilter: string;
  onUserFilterChange: (value: string) => void;
  filteredUsers: readonly UserListItem[];
  selectedUserId: string;
  onSelectUserId: (id: string) => void;
  hasMoreUsers?: boolean;
  isLoadingMoreUsers?: boolean;
  isSearchingUsers?: boolean;
  onLoadMoreUsers?: () => void;
}

export const BanTargetSelector: React.FC<BanTargetSelectorProps> = ({
  preselectedComplaint,
  lockedParties,
  userFilter,
  onUserFilterChange,
  filteredUsers,
  selectedUserId,
  onSelectUserId,
  hasMoreUsers = false,
  isLoadingMoreUsers = false,
  isSearchingUsers = false,
  onLoadMoreUsers,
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
              const active = String(party.userId) === selectedUserId;
              return (
                <button
                  key={party.userId}
                  type="button"
                  className={`role-option ${active ? "active" : ""}`}
                  onClick={() => onSelectUserId(String(party.userId))}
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
    );
  }

  return (
    <>
      <label htmlFor="ban-user-filter">
        Filter User (Name, Username, Email, or Role)
        <input
          id="ban-user-filter"
          type="text"
          placeholder="Search by full name, username, email, or role..."
          value={userFilter}
          onChange={(e) => onUserFilterChange(e.target.value)}
        />
      </label>

      <label htmlFor="ban-user-select">
        Target User * (Admins cannot be banned)
        <select
          id="ban-user-select"
          required
          value={selectedUserId}
          onChange={(e) => onSelectUserId(e.target.value)}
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
              <option key={u.userId} value={u.userId} disabled={ineligible || u.isBanned}>
                {u.fullName} (@{u.userName}) — [{u.role}] ({statusNote})
              </option>
            );
          })}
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
  );
};
