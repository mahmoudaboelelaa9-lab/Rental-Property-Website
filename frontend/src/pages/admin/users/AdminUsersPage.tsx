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
import { USER_ROLES } from "../../../constants/statuses";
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
import { CreateAdminModal } from "./components/CreateAdminModal";
import type { UserListItem } from "../../../types/dtos/UserDtos";
import styles from "./AdminUsersPage.module.css";

export const AdminUsersPage: React.FC = () => {
  const { user: currentUser } = useAuth();
  const toast = useToast();

  const [roleFilter, setRoleFilter] = useState("");
  const [banFilter, setBanFilter] = useState<"" | "true" | "false">("");
  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_ADMIN_PAGE_SIZE);

  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [banTargetUser, setBanTargetUser] = useState<UserListItem | null>(null);
  const [penaltyTargetUser, setPenaltyTargetUser] = useState<UserListItem | null>(null);
  const [liftBanTarget, setLiftBanTarget] = useState<UserListItem | null>(null);

  const filterParams = useMemo(
    () => ({
      role: roleFilter || undefined,
      isBanned: banFilter === "" ? undefined : banFilter === "true",
      search: appliedSearch || undefined,
      page,
      pageSize,
    }),
    [roleFilter, banFilter, appliedSearch, page, pageSize]
  );

  const { data, isPending, isFetching, isError, error, refetch } = useAuthQuery(
    (signal) => usersApi.getAllUsers(filterParams, signal),
    queryKeys.users.adminList(filterParams)
  );

  const users = data?.items ?? [];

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
            Manage tenant, landlord, and administrator accounts, penalties, and bans
            {isFetching && !isPending ? " · Refreshing..." : ""}
          </p>
        </div>
        <div className="action-row">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setCreateOpen(true)}
            data-testid="open-create-admin-btn"
          >
            + Create Admin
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
            aria-label="Filter by ban state"
            value={banFilter}
            onChange={(e) => {
              setBanFilter(e.target.value as "" | "true" | "false");
              setPage(1);
            }}
          >
            <option value="">All Statuses</option>
            <option value="true">Banned Only</option>
            <option value="false">Active (Not Banned)</option>
          </select>
          <button type="submit" className="btn btn-primary btn-sm">
            Apply
          </button>
        </form>

        {isPending && !data ? (
          <TableSkeleton showToolbar rows={6} columns={6} label="Loading users..." />
        ) : isError && !data ? (
          <ErrorState error={error} fallbackMessage="Failed to load users." onRetry={refetch} />
        ) : users.length === 0 ? (
          <EmptyState
            title="No matching users"
            description="Try clearing or adjusting your search and filter criteria."
            actionLabel="Reset Filters"
            onAction={() => {
              setRoleFilter("");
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
              onRequestLiftBan={(u) => setLiftBanTarget(u)}
              onOpenBan={(u) => setBanTargetUser(u)}
              onOpenPenalty={(u) => setPenaltyTargetUser(u)}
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

      <CreateAdminModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={() => {
          void refetch();
        }}
      />

      <IssueBanModal
        open={banTargetUser !== null}
        lockedUser={banTargetUser}
        onClose={() => setBanTargetUser(null)}
        onBanned={() => {
          void queryClient.invalidateQueries({ queryKey: queryKeys.users.all });
          void queryClient.invalidateQueries({ queryKey: queryKeys.governance.all });
        }}
      />

      <IssuePenaltyModal
        open={penaltyTargetUser !== null}
        lockedUser={penaltyTargetUser}
        onClose={() => setPenaltyTargetUser(null)}
        onCreated={() => {
          void queryClient.invalidateQueries({ queryKey: queryKeys.users.all });
          void queryClient.invalidateQueries({ queryKey: queryKeys.governance.all });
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
