import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../../contexts/AuthContext";
import { EmptyState } from "../../../components/common/EmptyState";
import { ErrorState } from "../../../components/common/ErrorState";
import { PageSeo } from "../../../components/common/PageSeo";
import { Pagination } from "../../../components/common/Pagination";
import { ConfirmModal } from "../../../components/modal/ConfirmModal";
import { TableSkeleton } from "../../../components/skeleton";
import { DEFAULT_ADMIN_PAGE_SIZE } from "../../../constants/pagination";
import { ROUTES } from "../../../constants/routes";
import { ACCOUNT_STATUSES, USER_ROLES } from "../../../constants/statuses";
import { useAuthQuery } from "../../../hooks/useAuthQuery";
import { useToast } from "../../../hooks/useToast";
import { queryClient } from "../../../hooks/queryClient";
import { queryKeys } from "../../../hooks/queryKeys";
import { getErrorMessage } from "../../../utils/ErrorHandling";
import { governanceApi } from "../../../services/apis/shared/GovernanceAPIs";
import { IssueBanModal } from "../bans/components/IssueBanModal";
import { IssuePenaltyModal } from "../penalties/components/IssuePenaltyModal";
import { usersApi } from "../../../services/apis/shared/UserAPIs";
import { AdminUsersTable } from "./components/AdminUsersTable";
import { CreateUserModal } from "./components/CreateUserModal";
import type { AdminManageableStatus, UserListItem } from "../../../types/dtos/UserDtos";
import styles from "./AdminUsersPage.module.css";

export const AdminUsersPage: React.FC = () => {
  const { user: currentUser } = useAuth();
  const toast = useToast();

  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [banFilter, setBanFilter] = useState<"" | "true" | "false">("");
  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_ADMIN_PAGE_SIZE);

  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [banTargetUserId, setBanTargetUserId] = useState<number | null>(null);
  const [penaltyTargetUserId, setPenaltyTargetUserId] = useState<number | null>(null);
  const [liftBanTarget, setLiftBanTarget] = useState<UserListItem | null>(null);

  const filterParams = useMemo(
    () => ({
      role: roleFilter || undefined,
      status: statusFilter || undefined,
      isBanned: banFilter === "" ? undefined : banFilter === "true",
      search: appliedSearch || undefined,
      page,
      pageSize,
    }),
    [roleFilter, statusFilter, banFilter, appliedSearch, page, pageSize]
  );

  const { data, isPending, isFetching, isError, error, refetch } = useAuthQuery(
    (signal) => usersApi.getAllUsers(filterParams, signal),
    queryKeys.users.adminList(filterParams)
  );

  const users = data?.items ?? [];

  const handleStatusChange = async (userId: number, status: AdminManageableStatus) => {
    setUpdatingId(userId);
    try {
      await usersApi.updateUserStatus(userId, status);
      toast.success(`User status updated to ${status}.`);
      await queryClient.invalidateQueries({ queryKey: queryKeys.users.all });
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to update user status."));
    } finally {
      setUpdatingId(null);
    }
  };

  const handleConfirmLiftBan = async () => {
    if (!liftBanTarget) return;
    setUpdatingId(liftBanTarget.userId);
    try {
      await governanceApi.liftBan(liftBanTarget.userId);
      toast.success(`Ban lifted for ${liftBanTarget.fullName}.`);
      setLiftBanTarget(null);
      await queryClient.invalidateQueries({ queryKey: queryKeys.users.all });
      await queryClient.invalidateQueries({ queryKey: queryKeys.governance.all });
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to lift ban."));
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className={styles.pageContainer}>
      <PageSeo title="User Management" />
      <div className="page-header">
        <div>
          <h1>User Management</h1>
          <p className="subtitle">
            Manage tenant, landlord, and administrator accounts, statuses, penalties, and bans
            {isFetching && !isPending ? " · Refreshing..." : ""}
          </p>
        </div>
        <div className="action-row">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setCreateOpen(true)}
            data-testid="open-create-user-btn"
          >
            + Create Admin / User
          </button>
          <Link to={ROUTES.ADMIN.USERS_NEW} className="btn btn-outline">
            New Admin Page
          </Link>
        </div>
      </div>

      <div className="card">
        <form
          className="toolbar"
          onSubmit={(e) => {
            e.preventDefault();
            setAppliedSearch(searchInput.trim());
            setPage(1);
          }}
        >
          <input
            type="search"
            aria-label="Search users"
            placeholder="Search name, username, or email..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
          <select
            aria-label="Filter by role"
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Roles</option>
            {USER_ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Statuses</option>
            {ACCOUNT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by ban state"
            value={banFilter}
            onChange={(e) => {
              setBanFilter(e.target.value as "" | "true" | "false");
              setPage(1);
            }}
          >
            <option value="">All Ban States</option>
            <option value="true">Banned Only</option>
            <option value="false">Not Banned</option>
          </select>
          <button type="submit" className="btn btn-primary btn-sm">
            Apply
          </button>
        </form>

        {isPending && !data ? (
          <TableSkeleton showToolbar rows={6} columns={7} label="Loading users..." />
        ) : isError && !data ? (
          <ErrorState error={error} fallbackMessage="Failed to load users." onRetry={refetch} />
        ) : users.length === 0 ? (
          <EmptyState
            title="No matching users"
            description="Try clearing or adjusting your search and filter criteria."
            actionLabel="Reset Filters"
            onAction={() => {
              setRoleFilter("");
              setStatusFilter("");
              setBanFilter("");
              setSearchInput("");
              setAppliedSearch("");
              setPage(1);
            }}
          />
        ) : (
          <>
            <AdminUsersTable
              users={users}
              currentUserId={currentUser?.userId}
              updatingId={updatingId}
              onStatusChange={handleStatusChange}
              onRequestLiftBan={(u) => setLiftBanTarget(u)}
              onOpenBan={(uid) => setBanTargetUserId(uid)}
              onOpenPenalty={(uid) => setPenaltyTargetUserId(uid)}
            />
            {data && (
              <Pagination
                page={data.page}
                totalPages={data.totalPages}
                totalCount={data.totalCount}
                pageSize={data.pageSize}
                onPageChange={setPage}
                onPageSizeChange={(next) => {
                  setPageSize(next);
                  setPage(1);
                }}
              />
            )}
          </>
        )}
      </div>

      <CreateUserModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={() => {
          void queryClient.invalidateQueries({ queryKey: queryKeys.users.all });
        }}
      />

      <IssueBanModal
        open={banTargetUserId !== null}
        preselectedUserId={banTargetUserId}
        onClose={() => setBanTargetUserId(null)}
        onBanned={() => {
          void queryClient.invalidateQueries({ queryKey: queryKeys.users.all });
        }}
      />

      <IssuePenaltyModal
        open={penaltyTargetUserId !== null}
        preselectedRecipientUserId={penaltyTargetUserId}
        onClose={() => setPenaltyTargetUserId(null)}
        onCreated={() => {
          void queryClient.invalidateQueries({ queryKey: queryKeys.users.all });
        }}
      />

      <ConfirmModal
        open={liftBanTarget !== null}
        title="Lift Account Ban"
        message={
          liftBanTarget
            ? `Are you sure you want to lift the active ban on ${liftBanTarget.fullName} (@${liftBanTarget.userName})?`
            : ""
        }
        confirmLabel="Lift Ban"
        busy={liftBanTarget !== null && updatingId === liftBanTarget.userId}
        onCancel={() => setLiftBanTarget(null)}
        onConfirm={handleConfirmLiftBan}
      />
    </div>
  );
};
