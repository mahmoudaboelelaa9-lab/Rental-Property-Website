import React from "react";
import { Link } from "react-router-dom";
import { ROUTES } from "../../../../constants/routes";
import { formatDate } from "../../../../utils/Formatter";
import { getUserBanTooltip, isUserCurrentlyBanned } from "../../../../utils/userStatus";
import type { UserListItem } from "../../../../types/dtos/UserDtos";

interface AdminUsersTableProps {
  users: UserListItem[];
  currentUserId?: number;
  updatingId: number | null;
  onRequestLiftBan: (user: UserListItem) => void;
  onOpenBan: (user: UserListItem) => void;
  onOpenPenalty: (user: UserListItem) => void;
}

export const AdminUsersTable: React.FC<AdminUsersTableProps> = ({
  users,
  currentUserId,
  updatingId,
  onRequestLiftBan,
  onOpenBan,
  onOpenPenalty,
}) => {
  return (
    <div className="table-wrap">
      <table data-testid="admin-users-table">
        <thead>
          <tr>
            <th>User</th>
            <th>Role</th>
            <th>Ban Status</th>
            <th>Penalties</th>
            <th>Rating</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {users.map((u) => {
            const isSelf = currentUserId === u.userId;
            const currentlyBanned = isUserCurrentlyBanned(u);
            const banTooltip = getUserBanTooltip(u);
            return (
              <tr key={u.userId}>
                <td>
                  <strong>
                    <Link to={ROUTES.USER_PROFILE(u.userId)}>{u.fullName}</Link>
                  </strong>
                  <div className="field-hint">
                    @{u.userName} · {u.email}
                  </div>
                </td>
                <td>
                  <span className={`role-badge role-${u.role.toLowerCase()}`}>{u.role}</span>
                </td>
                <td>
                  {currentlyBanned ? (
                    <span
                      className={`status-badge ${u.isPermanentBan ? "status-permanently-banned" : "status-banned"}`}
                      title={banTooltip}
                    >
                      {u.isPermanentBan
                        ? "Permanently Banned"
                        : u.banEndAt
                          ? `Banned until ${formatDate(u.banEndAt)}`
                          : "Banned"}
                    </span>
                  ) : (
                    <span className="status-badge status-active">Active</span>
                  )}
                </td>
                <td>
                  <span>
                    {u.nonBanPenaltyCount} {u.nonBanPenaltyCount === 1 ? "penalty" : "penalties"}
                  </span>
                  {u.nonBanPenaltyCount > 0 && <div className="field-hint">non-ban</div>}
                </td>
                <td>
                  {u.reviewCount && u.reviewCount > 0 && u.avgRating != null ? (
                    <span>
                      <span className="stars">★</span> {u.avgRating.toFixed(1)} ({u.reviewCount})
                    </span>
                  ) : (
                    <span className="field-hint">—</span>
                  )}
                </td>
                <td>
                  <div className="action-row">
                    <Link to={ROUTES.USER_PROFILE(u.userId)} className="btn btn-outline btn-sm">
                      View
                    </Link>
                    {!isSelf && u.role !== "Admin" && (
                      <>
                        {currentlyBanned ? (
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            disabled={updatingId === u.userId}
                            onClick={() => onRequestLiftBan(u)}
                          >
                            Lift Ban
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            disabled={updatingId === u.userId}
                            onClick={() => onOpenBan(u)}
                          >
                            Ban
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          disabled={updatingId === u.userId}
                          onClick={() => onOpenPenalty(u)}
                        >
                          Penalty
                        </button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};
