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
import { VIEWING_STATUSES } from "../../../constants/statuses";
import { useAuthQuery } from "../../../hooks/useAuthQuery";
import { useToast } from "../../../hooks/useToast";
import { queryClient } from "../../../hooks/queryClient";
import { queryKeys } from "../../../hooks/queryKeys";
import { getErrorMessage } from "../../../utils/ErrorHandling";
import { isViewingDateTimeInPastOrNow } from "../../../utils/validation";
import { viewingsApi } from "../../../services/apis/shared/ViewingAPIs";
import type { PropertyViewing } from "../../../types/dtos/ViewingDtos";
import styles from "./TenantViewingsPage.module.css";

export const TenantViewingsPage: React.FC = () => {
  const toast = useToast();
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [cancellingViewing, setCancellingViewing] = useState<PropertyViewing | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const params = useMemo(
    () => ({
      status: statusFilter || undefined,
      pageNumber: page,
      pageSize,
    }),
    [statusFilter, page, pageSize]
  );

  const { data, isPending, isFetching, isError, error, refetch } = useAuthQuery(
    (signal) => viewingsApi.getMyViewingsPaged(params, signal),
    queryKeys.viewings.mine(params)
  );

  const viewings = data?.items ?? [];

  const handleConfirmCancel = async () => {
    if (!cancellingViewing) return;
    setSubmitting(true);
    try {
      await viewingsApi.updateMyViewing(
        cancellingViewing.propertyId,
        cancellingViewing.tenantId,
        cancellingViewing.viewingDate,
        {
          status: "Cancelled",
          feedbackNotes: cancellingViewing.feedbackNotes || undefined,
        }
      );
      toast.success("Viewing appointment cancelled.");
      setCancellingViewing(null);
      await queryClient.invalidateQueries({ queryKey: queryKeys.viewings.all });
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to cancel viewing."));
      setCancellingViewing(null);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={styles.pageContainer}>
      <PageSeo title="My Viewing Appointments" />
      <div className="page-header">
        <div>
          <h2>My Viewing Appointments</h2>
          <p className="subtitle">
            Track and manage your scheduled property inspections
            {isFetching && !isPending ? " · Refreshing..." : ""}
          </p>
        </div>
        <Link to={ROUTES.PROPERTIES} className="btn btn-primary">
          Explore Properties
        </Link>
      </div>

      <div className="card">
        <div className="toolbar">
          <select
            aria-label="Filter viewings by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Statuses</option>
            {VIEWING_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
          <button type="button" className="btn btn-outline" onClick={refetch}>
            Refresh
          </button>
        </div>

        {isPending && !data ? (
          <TableSkeleton rows={5} columns={6} label="Loading appointments..." />
        ) : isError && !data ? (
          <ErrorState
            error={error}
            fallbackMessage="Failed to load your viewing appointments."
            onRetry={refetch}
          />
        ) : viewings.length === 0 ? (
          <EmptyState
            title="No viewing appointments"
            description="You have no viewing appointments matching this filter."
            actionLabel="Explore Properties"
            actionTo={ROUTES.PROPERTIES}
          />
        ) : (
          <>
            <div className="table-wrap">
              <table data-testid="tenant-viewings-table">
                <thead>
                  <tr>
                    <th>Property</th>
                    <th>Landlord</th>
                    <th>Date & Time</th>
                    <th>Status</th>
                    <th>Notes</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {viewings.map((v) => {
                    const canCancel =
                      v.status === "Scheduled" &&
                      !isViewingDateTimeInPastOrNow(v.viewingDate, v.viewingTime);

                    return (
                      <tr key={`${v.propertyId}-${v.tenantId}-${v.viewingDate}`}>
                        <td>
                          <Link to={ROUTES.PROPERTY_DETAIL(v.propertyId)}>{v.propertyAddress}</Link>
                          <div className="field-hint">
                            {v.propertyDistrict} · {v.propertyPrice.toLocaleString()} EGP/mo
                          </div>
                        </td>
                        <td>
                          <Link to={ROUTES.USER_PROFILE(v.landlordId)}>{v.landlordName}</Link>
                          {v.landlordPhone && <div className="field-hint">{v.landlordPhone}</div>}
                        </td>
                        <td>
                          {v.viewingDate}
                          <div className="field-hint">{v.viewingTime}</div>
                        </td>
                        <td>
                          <StatusBadge status={v.status} />
                        </td>
                        <td>{v.feedbackNotes || "—"}</td>
                        <td>
                          {canCancel ? (
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={() => setCancellingViewing(v)}
                            >
                              Cancel
                            </button>
                          ) : (
                            "—"
                          )}
                        </td>
                      </tr>
                    );
                  })}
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
        open={cancellingViewing != null}
        title="Cancel Viewing Appointment"
        message={
          cancellingViewing
            ? `Are you sure you want to cancel your scheduled viewing at "${cancellingViewing.propertyAddress}" on ${cancellingViewing.viewingDate} at ${cancellingViewing.viewingTime}?`
            : ""
        }
        confirmLabel="Cancel Viewing"
        variant="danger"
        busy={submitting}
        onConfirm={handleConfirmCancel}
        onCancel={() => setCancellingViewing(null)}
      />
    </div>
  );
};
