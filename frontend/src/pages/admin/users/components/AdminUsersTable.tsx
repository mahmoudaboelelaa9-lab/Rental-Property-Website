import React from "react";
import { Link } from "react-router-dom";
import { StatusBadge } from "../../../../components/StatusBadge";
import { ROUTES } from "../../../../constants/routes";
import { ACCOUNT_STATUSES } from "../../../../constants/statuses";
import { formatDate } from "../../../../utils/Formatter";
import type { AdminManageableStatus, UserListItem } from "../../../../types/dtos/UserDtos";

interface AdminUsersTableProps {
  users: UserListItem[];
  currentUserId?: number;
  updatingId: number | null;
  onStatusChange: (userId: number, status: AdminManageableStatus) => void;
  onRequestLiftBan: (user: UserListItem) => void;
  onOpenBan: (userId: number) => void;
  onOpenPenalty: (userId: number) => void;
}

export const AdminUsersTable: React.FC<AdminUsersTableProps> = ({
  users,
  currentUserId,
  updatingId,
  onStatusChange,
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
            <th>Status</th>
            <th>Ban</th>
            <th>Penalties</th>
            <th>Rating</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {users.map((u) => {
            const isSelf = currentUserId === u.userId;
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
                  <select
                    aria-label={`Account status for ${u.fullName}`}
                    value={u.accountStatus}
                    disabled={updatingId === u.userId || isSelf}
                    onChange={(e) =>
                      onStatusChange(u.userId, e.target.value as AdminManageableStatus)
                    }
                  >
                    {ACCOUNT_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </td>
                <td>
                  {u.isBanned ? (
                    <span className="status-badge status-banned">
                      {u.isPermanentBan
                        ? "Permanent"
                        : u.banEndAt
                          ? `Until ${formatDate(u.banEndAt)}`
                          : "Banned"}
                    </span>
                  ) : (
                    <StatusBadge status="Active" />
                  )}
                </td>
                <td>
                  <span>{u.priorPenaltyCount} total</span>
                  {u.nonBanPenaltyCount > 0 && (
                    <div className="field-hint">{u.nonBanPenaltyCount} non-ban</div>
                  )}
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
                        {u.isBanned ? (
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
                            onClick={() => onOpenBan(u.userId)}
                          >
                            Ban
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          disabled={updatingId === u.userId}
                          onClick={() => onOpenPenalty(u.userId)}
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
