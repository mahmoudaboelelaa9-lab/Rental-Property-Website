import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { extractErrorMessage } from "../../../api/axiosClient";
import { usersApi } from "../api";
import type { UserListItem } from "../types";

export const AdminUsersPage: React.FC = () => {
  const [users, setUsers] = useState<UserListItem[]>([]);
  const [roleFilter, setRoleFilter] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchUsers = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await usersApi.getAllUsers(roleFilter || undefined, search.trim() || undefined);
      setUsers(data);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load users."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, [roleFilter]);

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h2>User Directory</h2>
          <p className="subtitle">Manage platform accounts, roles, ban status, and penalty counts</p>
        </div>
        <Link to="/admin/users/new" className="btn btn-primary">
          + Create Admin
        </Link>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="card">
        <form
          className="toolbar"
          onSubmit={(e) => {
            e.preventDefault();
            fetchUsers();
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
          <button type="submit" className="btn btn-primary">
            Search
          </button>
          <button type="button" className="btn btn-outline" onClick={fetchUsers}>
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
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Username / Email</th>
                  <th>Role</th>
                  <th>Account Status</th>
                  <th>Penalties</th>
                  <th>Rating</th>
                  <th>Profile</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.userId}>
                    <td>
                      <strong>{u.fullName}</strong>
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
                      <span
                        className={`status-badge status-${u.accountStatus
                          .toLowerCase()
                          .replace(/\s+/g, "-")}`}
                      >
                        {u.isBanned
                          ? u.isPermanentBan
                            ? "Banned (Permanent)"
                            : "Banned (Temp)"
                          : u.accountStatus}
                      </span>
                      {u.isBanned && !u.isPermanentBan && u.banEndAt && (
                        <div className="field-hint">
                          Until {new Date(u.banEndAt).toLocaleDateString()}
                        </div>
                      )}
                    </td>
                    <td>{u.nonBanPenaltyCount}</td>
                    <td>
                      {u.avgRating != null ? `★ ${u.avgRating.toFixed(2)} (${u.reviewCount ?? 0})` : "—"}
                    </td>
                    <td>
                      <Link to={`/users/${u.userId}`} className="btn btn-outline btn-sm">
                        View
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
