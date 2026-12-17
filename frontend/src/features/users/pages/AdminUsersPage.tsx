import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { extractErrorMessage } from "../../../api/axiosClient";
import { useAuth } from "../../../auth/AuthContext";
import { ConfirmDialog } from "../../../components/ConfirmDialog";
import { StatusBadge } from "../../../components/StatusBadge";
import { governanceApi } from "../../governance/api";
import { IssueBanModal } from "../../governance/components/IssueBanModal";
import { usersApi } from "../api";
import { CreateUserModal } from "../components/CreateUserModal";
import type { AdminManageableStatus, UserListItem } from "../types";

export const AdminUsersPage: React.FC = () => {
  const { user: currentUser } = useAuth();

  const [users, setUsers] = useState<UserListItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [banFilter, setBanFilter] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [createOpen, setCreateOpen] = useState(false);
  const [banTargetUserId, setBanTargetUserId] = useState<number | null>(null);
  const [banModalOpen, setBanModalOpen] = useState(false);

  const [liftTarget, setLiftTarget] = useState<UserListItem | null>(null);
  const [lifting, setLifting] = useState(false);

  const [statusTarget, setStatusTarget] = useState<{
    user: UserListItem;
    nextStatus: AdminManageableStatus;
  } | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const fetchUsers = async (targetPage = page) => {
    setLoading(true);
    setError("");
    try {
      const isBanned =
        banFilter === "banned" ? true : banFilter === "not-banned" ? false : undefined;
      const data = await usersApi.getAllUsers({
        role: roleFilter || undefined,
        status: statusFilter || undefined,
        isBanned,
        search: search.trim() || undefined,
        page: targetPage,
        pageSize,
      });
      setUsers(data.items);
      setTotalCount(data.totalCount);
      setPage(data.page);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load users."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers(1);
  }, [roleFilter, statusFilter, banFilter]);

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  const handleConfirmStatusChange = async () => {
    if (!statusTarget) return;
    setUpdatingStatus(true);
    setError("");
    setSuccess("");
    try {
      await usersApi.updateUserStatus(statusTarget.user.userId, statusTarget.nextStatus);
      setSuccess(
        `Updated ${statusTarget.user.fullName}'s account status to ${statusTarget.nextStatus}.`
      );
      setStatusTarget(null);
      await fetchUsers(page);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to update account status."));
      setStatusTarget(null);
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleConfirmLiftBan = async () => {
    if (!liftTarget) return;
    setLifting(true);
    setError("");
    setSuccess("");
    try {
      await governanceApi.liftBan(liftTarget.userId);
      setSuccess(`Ban lifted for ${liftTarget.fullName}.`);
      setLiftTarget(null);
      await fetchUsers(page);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to lift ban."));
      setLiftTarget(null);
    } finally {
      setLifting(false);
    }
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h2>User Directory</h2>
          <p className="subtitle">
            Manage platform accounts, roles, account statuses, bans, and prior penalty counts
          </p>
        </div>
        <div className="action-row">
          <button type="button" className="btn btn-primary" onClick={() => setCreateOpen(true)}>
            + Create Admin / Landlord
          </button>
          <Link to="/admin/bans" className="btn btn-outline">
            Bans Management
          </Link>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <div className="card">
        <form
          className="toolbar"
          style={{ flexWrap: "wrap" }}
          onSubmit={(e) => {
            e.preventDefault();
            fetchUsers(1);
          }}
        >
          <input
            placeholder="Search by name, username, or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
            <option value="">All Roles</option>
            <option value="Tenant">Tenant</option>
            <option value="Landlord">Landlord</option>
            <option value="Admin">Admin</option>
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All Account Statuses</option>
            <option value="Active">Active</option>
            <option value="Banned">Banned</option>
            <option value="Suspended">Suspended</option>
            <option value="Deactivated">Deactivated</option>
          </select>
          <select value={banFilter} onChange={(e) => setBanFilter(e.target.value)}>
            <option value="">All Ban States</option>
            <option value="banned">Currently Banned</option>
            <option value="not-banned">Not Banned</option>
          </select>
          <button type="submit" className="btn btn-primary">
            Search
          </button>
          <button type="button" className="btn btn-outline" onClick={() => fetchUsers(page)}>
            Refresh
          </button>
        </form>

        {loading ? (
          <p>Loading users...</p>
        ) : users.length === 0 ? (
          <p className="subtitle" style={{ margin: 0 }}>
            No users match your filter.
          </p>
        ) : (
          <>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Username / Email</th>
                    <th>Role</th>
                    <th>Account Status / Ban</th>
                    <th>Prior Penalties</th>
                    <th>Rating</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => {
                    const isSelf = currentUser?.userId === u.userId;
                    const isAdmin = u.role === "Admin";
                    return (
                      <tr key={u.userId}>
                        <td>
                          <strong>{u.fullName}</strong>
                          {isSelf && <span className="field-hint"> (You)</span>}
                          {u.phone && <div className="field-hint">{u.phone}</div>}
                        </td>
                        <td>
                          @{u.userName}
                          <div className="field-hint">{u.email}</div>
                        </td>
                        <td>
                          <span className={`role-badge role-${u.role.toLowerCase()}`}>{u.role}</span>
                        </td>
                        <td>
                          <StatusBadge
                            status={
                              u.isBanned
                                ? u.isPermanentBan
                                  ? "Banned"
                                  : "Banned"
                                : u.accountStatus
                            }
                          />
                          {u.isBanned && (
                            <div className="field-hint">
                              {u.isPermanentBan
                                ? "Permanent Ban"
                                : u.banEndAt
                                ? `Temp until ${new Date(u.banEndAt).toLocaleString()}`
                                : "Temporary Ban"}
                            </div>
                          )}
                        </td>
                        <td>
                          <strong>{u.priorPenaltyCount}</strong>
                          {!isAdmin && u.priorPenaltyCount === 0 && (
                            <div className="field-hint">Not bannable yet</div>
                          )}
                        </td>
                        <td>
                          {u.avgRating != null
                            ? `★ ${u.avgRating.toFixed(2)} (${u.reviewCount ?? 0})`
                            : "—"}
                        </td>
                        <td>
                          <div className="action-row">
                            <Link to={`/users/${u.userId}`} className="btn btn-outline btn-sm">
                              Profile
                            </Link>

                            {!isAdmin && !isSelf && !u.isBanned && (
                              <select
                                aria-label={`Change account status for ${u.fullName}`}
                                value={u.accountStatus}
                                style={{ width: "auto", padding: "0.3rem 0.5rem", fontSize: "0.82rem" }}
                                onChange={(e) => {
                                  const next = e.target.value as AdminManageableStatus;
                                  if (next !== u.accountStatus) {
                                    setStatusTarget({ user: u, nextStatus: next });
                                  }
                                }}
                              >
                                <option value="Active">Active</option>
                                <option value="Suspended">Suspended</option>
                                <option value="Deactivated">Deactivated</option>
                              </select>
                            )}

                            {!isAdmin && !isSelf && u.isBanned && (
                              <button
                                type="button"
                                className="btn btn-success btn-sm"
                                onClick={() => setLiftTarget(u)}
                              >
                                Lift Ban
                              </button>
                            )}

                            {!isAdmin && !isSelf && !u.isBanned && (
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                disabled={u.priorPenaltyCount < 1}
                                title={
                                  u.priorPenaltyCount < 1
                                    ? "Requires at least 1 prior non-ban penalty before banning"
                                    : `Ban ${u.fullName}`
                                }
                                onClick={() => {
                                  setBanTargetUserId(u.userId);
                                  setBanModalOpen(true);
                                }}
                              >
                                Ban User
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div
              className="action-row"
              style={{ justifyContent: "space-between", marginTop: "1rem" }}
            >
              <span className="field-hint">
                Showing page {page} of {totalPages} ({totalCount} total accounts)
              </span>
              <div className="action-row">
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={page <= 1}
                  onClick={() => fetchUsers(page - 1)}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={page >= totalPages}
                  onClick={() => fetchUsers(page + 1)}
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      <CreateUserModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={() => {
          setSuccess("New account provisioned successfully.");
          fetchUsers(1);
        }}
      />

      <IssueBanModal
        open={banModalOpen}
        preselectedUserId={banTargetUserId}
        onClose={() => {
          setBanModalOpen(false);
          setBanTargetUserId(null);
        }}
        onBanned={() => {
          setSuccess("User ban issued successfully.");
          fetchUsers(page);
        }}
      />

      <ConfirmDialog
        open={Boolean(statusTarget)}
        title="Confirm Account Status Change"
        message={
          statusTarget
            ? `Change ${statusTarget.user.fullName}'s account status from ${statusTarget.user.accountStatus} to ${statusTarget.nextStatus}?`
            : ""
        }
        confirmLabel="Confirm Status Change"
        confirmVariant={statusTarget?.nextStatus === "Active" ? "success" : "warning"}
        busy={updatingStatus}
        onConfirm={handleConfirmStatusChange}
        onCancel={() => setStatusTarget(null)}
      />

      <ConfirmDialog
        open={Boolean(liftTarget)}
        title="Lift User Ban"
        message={
          liftTarget
            ? `Lift the active ban for ${liftTarget.fullName} and restore their account status to Active?`
            : ""
        }
        confirmLabel="Lift Ban"
        confirmVariant="success"
        busy={lifting}
        onConfirm={handleConfirmLiftBan}
        onCancel={() => setLiftTarget(null)}
      />
    </div>
  );
};
