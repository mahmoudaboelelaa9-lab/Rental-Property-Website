import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { EmptyState } from "../../../components/common/EmptyState";
import { ErrorState } from "../../../components/common/ErrorState";
import { PageSeo } from "../../../components/common/PageSeo";
import { Pagination } from "../../../components/common/Pagination";
import { ConfirmModal } from "../../../components/modal/ConfirmModal";
import { TableSkeleton } from "../../../components/skeleton";
import { StatusBadge } from "../../../components/StatusBadge";
import { DEFAULT_PAGE_SIZE } from "../../../constants/pagination";
import { ROUTES } from "../../../constants/routes";
import { useAuthQuery } from "../../../hooks/useAuthQuery";
import { useToast } from "../../../hooks/useToast";
import { queryClient } from "../../../hooks/queryClient";
import { queryKeys } from "../../../hooks/queryKeys";
import { getErrorMessage } from "../../../utils/ErrorHandling";
import { applicationsApi } from "../../../services/apis/shared/ApplicationAPIs";
import type { RentalApplicationItem } from "../../../types/dtos/ApplicationDtos";
import styles from "./TenantApplicationsPage.module.css";

export const TenantApplicationsPage: React.FC = () => {
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [withdrawTarget, setWithdrawTarget] = useState<RentalApplicationItem | null>(null);
  const [withdrawing, setWithdrawing] = useState(false);

  const params = useMemo(() => ({ pageNumber: page, pageSize }), [page, pageSize]);

  const { data, isPending, isFetching, isError, error, refetch } = useAuthQuery(
    (signal) => applicationsApi.getMinePaged(params, signal),
    queryKeys.applications.mine(params)
  );

  const applications = data?.items ?? [];

  const handleConfirmWithdraw = async () => {
    if (!withdrawTarget) return;
    setWithdrawing(true);
    try {
      const res = await applicationsApi.cancel(withdrawTarget.applicationId);
      toast.success(res.message || "Application withdrawn.");
      setWithdrawTarget(null);
      await queryClient.invalidateQueries({ queryKey: queryKeys.applications.all });
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to cancel application."));
      setWithdrawTarget(null);
    } finally {
      setWithdrawing(false);
    }
  };

  return (
    <div className={styles.pageContainer}>
      <PageSeo title="My Rental Applications" />
      <div className="page-header">
        <div>
          <h2>My Rental Applications</h2>
          <p className="subtitle">
            Track status of properties you have applied to rent
            {isFetching && !isPending ? " · Refreshing..." : ""}
          </p>
        </div>
        <Link to={ROUTES.PROPERTIES} className="btn btn-primary">
          Browse Available Properties
        </Link>
      </div>

      <div className="card">
        <div className="toolbar">
          <button type="button" className="btn btn-outline" onClick={refetch}>
            Refresh
          </button>
        </div>

        {isPending && !data ? (
          <TableSkeleton rows={5} columns={7} label="Loading applications..." />
        ) : isError && !data ? (
          <ErrorState
            error={error}
            fallbackMessage="Failed to load your rental applications."
            onRetry={refetch}
          />
        ) : applications.length === 0 ? (
          <EmptyState
            title="No rental applications yet"
            description="You have not submitted any rental applications yet."
            actionLabel="Browse Available Properties"
            actionTo={ROUTES.PROPERTIES}
          />
        ) : (
          <>
            <div className="table-wrap">
              <table data-testid="tenant-applications-table">
                <thead>
                  <tr>
                    <th>Property</th>
                    <th>Applied On</th>
                    <th>Move-In Date</th>
                    <th>Proposed Rent</th>
                    <th>Status</th>
                    <th>Notes</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {applications.map((app) => (
                    <tr key={app.applicationId}>
                      <td>
                        <Link to={ROUTES.PROPERTY_DETAIL(app.propertyId)}>
                          {app.propertyAddress}
                        </Link>
                        <div className="field-hint">{app.propertyDistrict}</div>
                      </td>
                      <td>{app.applicationDate}</td>
                      <td>{app.moveInDate || "—"}</td>
                      <td>
                        {app.monthlyRent != null ? `${app.monthlyRent.toLocaleString()} EGP` : "—"}
                      </td>
                      <td>
                        <StatusBadge status={app.status} />
                      </td>
                      <td>{app.notes || "—"}</td>
                      <td>
                        <div className="action-row">
                          {app.status === "Pending" && (
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={() => setWithdrawTarget(app)}
                            >
                              Withdraw
                            </button>
                          )}
                          {app.leaseId != null && (
                            <Link
                              to={ROUTES.TENANT.LEASE_DETAIL(app.leaseId)}
                              className="btn btn-primary btn-sm"
                            >
                              View Lease
                            </Link>
                          )}
                          {app.status !== "Pending" && app.leaseId == null && "—"}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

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

      <ConfirmModal
        open={withdrawTarget !== null}
        title="Withdraw Rental Application"
        message={
          withdrawTarget
            ? `Withdraw your rental application for "${withdrawTarget.propertyAddress}"?`
            : ""
        }
        confirmLabel="Withdraw Application"
        variant="danger"
        busy={withdrawing}
        onCancel={() => setWithdrawTarget(null)}
        onConfirm={handleConfirmWithdraw}
      />
    </div>
  );
};
