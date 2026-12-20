import React from "react";
import { StatusBadge } from "../../../../components/StatusBadge";
import type { UserListItem } from "../../../../types/dtos/UserDtos";
import type { ComplaintItem } from "../../../../types/dtos/GovernanceDtos";
import styles from "./IssueBanModal.module.css";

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
  lockedUser?: UserListItem | null;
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
  userError?: string;
}

export const BanTargetSelector: React.FC<BanTargetSelectorProps> = ({
  preselectedComplaint,
  lockedUser,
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
  userError,
}) => {
  if (preselectedComplaint) {
    return (
      <>
        <div className={styles.complaintPreviewCard}>
          <div className={styles.complaintPreviewHeader}>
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

  if (lockedUser) {
    return (
      <div>
        <span style={{ display: "block", marginBottom: "0.35rem", fontWeight: 600 }}>
          Target User * (Locked)
        </span>
        <div
          className={styles.lockedUserCard}
          data-testid="ban-locked-user-card"
          aria-readonly="true"
        >
          <div className={styles.lockedUserIdentity}>
            <div className={styles.lockedUserName}>{lockedUser.fullName}</div>
            <div className={styles.lockedUserMeta}>
              @{lockedUser.userName} · {lockedUser.email}
            </div>
            <div className={styles.lockedUserMeta}>
              {lockedUser.priorPenaltyCount} prior{" "}
              {lockedUser.priorPenaltyCount === 1 ? "penalty" : "penalties"}
            </div>
          </div>
          <div className={styles.lockedUserBadges}>
            <span className={`role-badge role-${lockedUser.role.toLowerCase()}`}>
              {lockedUser.role}
            </span>
            <span className={styles.lockedBadge}>Locked Target</span>
          </div>
        </div>
      </div>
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
          aria-invalid={Boolean(userError)}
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
        {userError && (
          <span className="field-error" role="alert">
            {userError}
          </span>
        )}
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
