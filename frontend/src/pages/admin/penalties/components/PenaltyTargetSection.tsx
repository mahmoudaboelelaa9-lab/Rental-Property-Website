import React from "react";
import { InlineSpinner } from "../../../../components/skeleton";
import { StatusBadge } from "../../../../components/StatusBadge";
import {
  formatComplaintOptionLabel,
  getComplaintInvolvementType,
} from "../../../../hooks/useAdminUsersPicker";
import { getErrorMessage } from "../../../../utils/ErrorHandling";
import type { UserListItem } from "../../../../types/dtos/UserDtos";
import type { ComplaintItem } from "../../../../types/dtos/GovernanceDtos";
import styles from "./IssuePenaltyModal.module.css";

export interface LockedAccusedParty {
  userId: number;
  fullName: string;
  userName: string;
  role: "Tenant" | "Landlord";
}

interface PenaltyTargetSectionProps {
  preselectedComplaint?: ComplaintItem | null;
  lockedUser?: UserListItem | null;
  lockedAccused: LockedAccusedParty | null;
  selectedComplaintId: string;
  onComplaintChange: (complaintId: string) => void;
  activeComplaint: ComplaintItem | null;
  allComplaints: readonly ComplaintItem[];
  selectableComplaints: readonly ComplaintItem[];
  resolvedOnlyCount: number;
  complaintsLoading: boolean;
  complaintsError: unknown;
  isComplaintsError: boolean;
  onRetryComplaints: () => void;
  recipientFilter: string;
  onRecipientFilterChange: (value: string) => void;
  filteredUsers: readonly UserListItem[];
  recipientUserId: string;
  onRecipientChange: (userId: string) => void;
  recipientError?: string;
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
      className={styles.lockedUserCard}
      aria-readonly="true"
    >
      <div className={styles.lockedUserIdentity}>
        <div className={styles.lockedUserName}>
          {party.fullName}
          {party.userName ? ` (@${party.userName})` : ""}
        </div>
        <div className={styles.lockedUserMeta}>{party.role} · Filed Against (Locked)</div>
      </div>
      <div className={styles.lockedUserBadges}>
        <StatusBadge status="Filed Against" />
      </div>
    </div>
  </div>
);

export const PenaltyTargetSection: React.FC<PenaltyTargetSectionProps> = ({
  preselectedComplaint,
  lockedUser,
  lockedAccused,
  selectedComplaintId,
  onComplaintChange,
  activeComplaint,
  allComplaints,
  selectableComplaints,
  resolvedOnlyCount,
  complaintsLoading,
  complaintsError,
  isComplaintsError,
  onRetryComplaints,
  recipientFilter,
  onRecipientFilterChange,
  filteredUsers,
  recipientUserId,
  onRecipientChange,
  recipientError,
  hasMoreUsers = false,
  isLoadingMoreUsers = false,
  isSearchingUsers = false,
  onLoadMoreUsers,
}) => {
  if (preselectedComplaint && lockedAccused) {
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

        <LockedRecipientCard party={lockedAccused} />
      </>
    );
  }

  const numericTargetId =
    /^\d+$/.test(recipientUserId) && Number(recipientUserId) > 0 ? Number(recipientUserId) : null;

  const activeInvolvement =
    activeComplaint && numericTargetId
      ? getComplaintInvolvementType(activeComplaint, numericTargetId)
      : null;

  return (
    <>
      {lockedUser ? (
        <div>
          <span style={{ display: "block", marginBottom: "0.35rem", fontWeight: 600 }}>
            Target User * (Locked)
          </span>
          <div
            className={styles.lockedUserCard}
            data-testid="penalty-locked-user-card"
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
              aria-invalid={Boolean(recipientError)}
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
            {recipientError && (
              <span className="field-error" role="alert">
                {recipientError}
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
      )}

      <div className={styles.complaintFieldWrap}>
        <label htmlFor="penalty-complaint-select">
          Linked Complaint (Optional — Filtered to target user)
          {!numericTargetId ? (
            <select
              id="penalty-complaint-select"
              className={styles.selectDisabled}
              disabled
              value=""
              aria-disabled="true"
            >
              <option value="">Select a user first</option>
            </select>
          ) : complaintsLoading ? (
            <select
              id="penalty-complaint-select"
              className={styles.selectDisabled}
              disabled
              value=""
              aria-busy="true"
            >
              <option value="">Loading complaints...</option>
            </select>
          ) : isComplaintsError ? (
            <select
              id="penalty-complaint-select"
              className={styles.selectDisabled}
              disabled
              value=""
            >
              <option value="">None (No linked complaint)</option>
            </select>
          ) : selectableComplaints.length === 0 ? (
            <select
              id="penalty-complaint-select"
              className={styles.selectDisabled}
              disabled
              value=""
            >
              <option value="">None (No linked complaint)</option>
            </select>
          ) : (
            <select
              id="penalty-complaint-select"
              value={selectedComplaintId}
              onChange={(e) => onComplaintChange(e.target.value)}
            >
              <option value="">None (No linked complaint — Direct Penalty)</option>
              {selectableComplaints.map((c) => (
                <option key={c.complaintId} value={c.complaintId}>
                  {formatComplaintOptionLabel(c, numericTargetId)}
                </option>
              ))}
            </select>
          )}
        </label>

        {!numericTargetId && (
          <span className="field-hint">
            Choose a recipient above to load complaints filed by or against them.
          </span>
        )}

        {complaintsLoading && (
          <span className={styles.complaintLoadingRow}>
            <InlineSpinner /> Loading complaints for this user...
          </span>
        )}

        {numericTargetId && !complaintsLoading && isComplaintsError && (
          <div className={styles.complaintErrorBox} role="alert">
            <span>
              {getErrorMessage(complaintsError, "Failed to load complaints for this user.")}
            </span>
            <button type="button" className="btn btn-outline btn-sm" onClick={onRetryComplaints}>
              Retry
            </button>
          </div>
        )}

        {numericTargetId &&
          !complaintsLoading &&
          !isComplaintsError &&
          selectableComplaints.length === 0 && (
            <div className={styles.complaintEmptyNote}>
              {allComplaints.length === 0
                ? "No complaints filed by or against this user. You can submit with no linked complaint."
                : resolvedOnlyCount > 0
                  ? "No unresolved complaints filed by or against this user (resolved complaints are read-only and excluded). You can submit with no linked complaint."
                  : "No complaints available for this user."}
            </div>
          )}

        {activeComplaint && (
          <div className={styles.complaintPreviewCard} data-testid="penalty-selected-complaint">
            <div className={styles.complaintPreviewHeader}>
              <strong>
                #{activeComplaint.complaintId} · {activeComplaint.propertyAddress} (
                {activeComplaint.district})
              </strong>
              <div className={styles.lockedUserBadges}>
                <StatusBadge status={activeComplaint.status} />
                {activeInvolvement && (
                  <span className={styles.lockedBadge}>
                    {activeInvolvement === "Against" ? "Against user" : "Filed by user"}
                  </span>
                )}
              </div>
            </div>
            <div className="field-hint">
              Filed by <strong>{activeComplaint.filedByName}</strong> ({activeComplaint.filedBy})
              against <strong>{activeComplaint.againstName}</strong> ({activeComplaint.againstRole})
            </div>
            <div style={{ fontSize: "0.86rem" }}>{activeComplaint.description}</div>
          </div>
        )}
      </div>
    </>
  );
};
