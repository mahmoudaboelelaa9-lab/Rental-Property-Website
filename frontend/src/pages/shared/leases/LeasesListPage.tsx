import React, { useMemo, useState } from "react";
import { useAuth } from "../../../contexts/AuthContext";
import { EmptyState } from "../../../components/common/EmptyState";
import { ErrorState } from "../../../components/common/ErrorState";
import { PageSeo } from "../../../components/common/PageSeo";
import { Pagination } from "../../../components/common/Pagination";
import { TableSkeleton } from "../../../components/skeleton";
import { DEFAULT_PAGE_SIZE } from "../../../constants/pagination";
import { ROUTES } from "../../../constants/routes";
import { useAuthQuery } from "../../../hooks/useAuthQuery";
import { queryKeys } from "../../../hooks/queryKeys";
import { PropertyAPIs } from "../../../services/apis/shared/PropertyAPIs";
import { leasesApi } from "../../../services/apis/shared/LeaseAPIs";
import { LeasesTable } from "./components/LeasesTable";
import {
  LeaseTerminationModals,
  type LeaseActionTarget,
} from "./components/LeaseTerminationModals";
import { LEASE_STATUS_OPTIONS } from "../../../types/dtos/LeaseDtos";
import styles from "./LeasesListPage.module.css";

export const LeasesListPage: React.FC = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === "Admin";
  const isLandlord = user?.role === "Landlord";
  const isTenant = user?.role === "Tenant";

  const detailBasePath = isAdmin
    ? "/admin/leases"
    : isLandlord
      ? ROUTES.LANDLORD.LEASES
      : ROUTES.TENANT.LEASES;

  const [statusFilter, setStatusFilter] = useState("");
  const [districtFilter, setDistrictFilter] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [pendingAction, setPendingAction] = useState<LeaseActionTarget | null>(null);

  const districtsQuery = useAuthQuery(
    (signal) => PropertyAPIs.getDistricts(signal),
    queryKeys.properties.districts(),
    { enabled: isAdmin }
  );

  const adminParams = useMemo(
    () => ({
      status: statusFilter || undefined,
      district: districtFilter || undefined,
      q: appliedSearch || undefined,
      pageNumber: page,
      pageSize,
    }),
    [statusFilter, districtFilter, appliedSearch, page, pageSize]
  );

  const mineParams = useMemo(
    () => ({
      status: statusFilter || undefined,
      pageNumber: page,
      pageSize,
    }),
    [statusFilter, page, pageSize]
  );

  const listQuery = useAuthQuery(
    (signal) =>
      isAdmin
        ? leasesApi.getAllAdminLeasesPaged(adminParams, signal)
        : leasesApi.getMyLeasesPaged(mineParams, signal),
    isAdmin ? queryKeys.leases.admin(adminParams) : queryKeys.leases.mine(mineParams)
  );

  const pendingBadgeQuery = useAuthQuery(
    (signal) =>
      leasesApi.getAllAdminLeasesPaged(
        { status: "Pending Termination", pageNumber: 1, pageSize: 1 },
        signal
      ),
    queryKeys.leases.admin({ badge: "pending-termination" }),
    { enabled: isAdmin }
  );

  const leases = listQuery.data?.items ?? [];
  const districts = districtsQuery.data ?? [];
  const pendingTerminationCount = isAdmin
    ? statusFilter === "Pending Termination" && !districtFilter && !appliedSearch
      ? (listQuery.data?.totalCount ?? 0)
      : (pendingBadgeQuery.data?.totalCount ?? 0)
    : 0;

  return (
    <div className={styles.pageContainer}>
      <PageSeo title={isAdmin ? "All Lease Contracts" : "My Lease Contracts"} />
      <div className="page-header">
        <div>
          <h2>{isAdmin ? "All Lease Contracts" : "My Lease Contracts"}</h2>
          <p className="subtitle">
            {isAdmin
              ? "Review termination requests, edit lease terms, or directly terminate active contracts"
              : isLandlord
                ? "Manage your active leases, occupants, and submit termination requests for Admin review"
                : "View your active and past lease contracts and registered occupants"}
            {listQuery.isFetching && !listQuery.isPending ? " · Refreshing..." : ""}
          </p>
        </div>
        <button type="button" className="btn btn-outline" onClick={listQuery.refetch}>
          Refresh
        </button>
      </div>

      {isAdmin && pendingTerminationCount > 0 && (
        <div className="pending-banner">
          <div>
            <strong>
              {pendingTerminationCount} Pending Termination{" "}
              {pendingTerminationCount === 1 ? "Request" : "Requests"}
            </strong>{" "}
            awaiting Admin review.
          </div>
          {statusFilter !== "Pending Termination" ? (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                setStatusFilter("Pending Termination");
                setPage(1);
              }}
            >
              Review Pending Requests
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => {
                setStatusFilter("");
                setPage(1);
              }}
            >
              Show All Leases
            </button>
          )}
        </div>
      )}

      <div className="card">
        <form
          className="toolbar"
          onSubmit={(e) => {
            e.preventDefault();
            setAppliedSearch(searchInput.trim());
            setPage(1);
          }}
        >
          {isAdmin && (
            <>
              <input
                type="search"
                aria-label="Search leases"
                placeholder="Search property address, district, tenant, or landlord..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
              />
              <select
                aria-label="Filter leases by district"
                value={districtFilter}
                onChange={(e) => {
                  setDistrictFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All Districts</option>
                {districts.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </>
          )}
          <select
            aria-label="Filter leases by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Statuses</option>
            {LEASE_STATUS_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
                {isAdmin && opt === "Pending Termination" && pendingTerminationCount > 0
                  ? ` (${pendingTerminationCount})`
                  : ""}
              </option>
            ))}
          </select>
          {isAdmin && (
            <button type="submit" className="btn btn-primary">
              Search
            </button>
          )}
          {(statusFilter || districtFilter || appliedSearch) && (
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => {
                setStatusFilter("");
                setDistrictFilter("");
                setSearchInput("");
                setAppliedSearch("");
                setPage(1);
              }}
            >
              Clear Filters
            </button>
          )}
        </form>

        {listQuery.isPending && !listQuery.data ? (
          <TableSkeleton rows={6} columns={8} label="Loading lease contracts..." />
        ) : listQuery.isError && !listQuery.data ? (
          <ErrorState
            error={listQuery.error}
            fallbackMessage="Failed to load lease contracts."
            onRetry={listQuery.refetch}
          />
        ) : leases.length === 0 ? (
          <EmptyState
            title="No lease contracts found"
            description={
              statusFilter
                ? `No lease contracts found with status "${statusFilter}".`
                : "No lease contracts match the current criteria."
            }
          />
        ) : (
          <>
            <LeasesTable
              leases={leases}
              detailBasePath={detailBasePath}
              isAdmin={isAdmin}
              isLandlord={isLandlord}
              isTenant={isTenant}
              onAction={setPendingAction}
            />
            {listQuery.data && (
              <Pagination
                page={listQuery.data.page}
                totalPages={listQuery.data.totalPages}
                totalCount={listQuery.data.totalCount}
                pageSize={listQuery.data.pageSize}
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

      <LeaseTerminationModals target={pendingAction} onClose={() => setPendingAction(null)} />
    </div>
  );
};
