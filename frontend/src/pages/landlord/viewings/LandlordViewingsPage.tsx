import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { EmptyState } from "../../../components/common/EmptyState";
import { ErrorState } from "../../../components/common/ErrorState";
import { PageSeo } from "../../../components/common/PageSeo";
import { Pagination } from "../../../components/common/Pagination";
import { BaseModal } from "../../../components/modal/BaseModal";
import { InlineSpinner, TableSkeleton } from "../../../components/skeleton";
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
import { propertiesApi } from "../../../services/apis/shared/PropertyAPIs";
import { viewingsApi } from "../../../services/apis/shared/ViewingAPIs";
import type { PropertyViewing } from "../../../types/dtos/ViewingDtos";
import styles from "./LandlordViewingsPage.module.css";

function getStatusNote(status: string): string {
  switch (status) {
    case "Completed":
      return "Automatically completed after viewing time";
    case "No-Show":
      return "Automatically marked No-Show after viewing time";
    case "Cancelled":
      return "Cancelled (becomes No-Show after viewing time)";
    default:
      return "";
  }
}

export const LandlordViewingsPage: React.FC = () => {
  const toast = useToast();
  const [statusFilter, setStatusFilter] = useState("");
  const [propertyIdFilter, setPropertyIdFilter] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);

  const [cancellingViewing, setCancellingViewing] = useState<PropertyViewing | null>(null);
  const [cancelNotes, setCancelNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const propertiesQuery = useAuthQuery(
    (signal) => propertiesApi.getLandlordProperties(signal),
    queryKeys.properties.landlordList({ scope: "filter" })
  );
  const properties = propertiesQuery.data ?? [];

  const params = useMemo(
    () => ({
      status: statusFilter || undefined,
      propertyId: propertyIdFilter ? Number(propertyIdFilter) : undefined,
      pageNumber: page,
      pageSize,
    }),
    [statusFilter, propertyIdFilter, page, pageSize]
  );

  const { data, isPending, isFetching, isError, error, refetch } = useAuthQuery(
    (signal) => viewingsApi.getLandlordViewingsPaged(params, signal),
    queryKeys.viewings.landlord(params)
  );

  const viewings = data?.items ?? [];

  const openCancelModal = (v: PropertyViewing) => {
    setCancellingViewing(v);
    setCancelNotes(v.feedbackNotes || "");
  };

  const handleConfirmCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancellingViewing) return;

    setSubmitting(true);
    try {
      await viewingsApi.updateLandlordViewing(
        cancellingViewing.propertyId,
        cancellingViewing.tenantId,
        cancellingViewing.viewingDate,
        {
          status: "Cancelled",
          feedbackNotes: cancelNotes.trim() || undefined,
        }
      );
      toast.success("Viewing appointment cancelled.");
      setCancellingViewing(null);
      setCancelNotes("");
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
      <PageSeo title="Viewing Requests" />
      <div className="page-header">
        <div>
          <h2>Viewing Requests</h2>
          <p className="subtitle">
            Review upcoming property viewings. Past viewings automatically transition to Completed
            or No-Show after their scheduled time.
            {isFetching && !isPending ? " · Refreshing..." : ""}
          </p>
        </div>
      </div>

      <div className="card">
        <div className="toolbar">
          <select
            aria-label="Filter viewings by property"
            value={propertyIdFilter}
            onChange={(e) => {
              setPropertyIdFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Properties ({properties.length})</option>
            {properties.map((p) => (
              <option key={p.propertyId} value={p.propertyId}>
                {p.address} ({p.district})
              </option>
            ))}
          </select>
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
          <TableSkeleton rows={5} columns={6} label="Loading viewing requests..." />
        ) : isError && !data ? (
          <ErrorState
            error={error}
            fallbackMessage="Failed to load viewing requests."
            onRetry={refetch}
          />
        ) : viewings.length === 0 ? (
          <EmptyState
            title="No viewing requests"
            description="No viewing requests match your current filters."
          />
        ) : (
          <>
            <div className="table-wrap">
              <table data-testid="landlord-viewings-table">
                <thead>
                  <tr>
                    <th>Property</th>
                    <th>Tenant</th>
                    <th>Date & Time</th>
                    <th>Status</th>
                    <th>Feedback Notes</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {viewings.map((v) => {
                    const key = `${v.propertyId}-${v.tenantId}-${v.viewingDate}`;
                    const canCancel =
                      v.status === "Scheduled" &&
                      !isViewingDateTimeInPastOrNow(v.viewingDate, v.viewingTime);
                    const statusNote = getStatusNote(v.status);

                    return (
                      <tr key={key}>
                        <td>
                          <Link to={ROUTES.PROPERTY_DETAIL(v.propertyId)}>{v.propertyAddress}</Link>
                          <div className="field-hint">{v.propertyDistrict}</div>
                        </td>
                        <td>
                          <Link to={ROUTES.USER_PROFILE(v.tenantId)}>{v.tenantName}</Link>
                          {v.tenantPhone && <div className="field-hint">{v.tenantPhone}</div>}
                        </td>
                        <td>
                          {v.viewingDate}
                          <div className="field-hint">{v.viewingTime}</div>
                        </td>
                        <td>
                          <StatusBadge status={v.status} />
                          {statusNote && <div className="field-hint">{statusNote}</div>}
                        </td>
                        <td>{v.feedbackNotes || "—"}</td>
                        <td>
                          {canCancel ? (
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={() => openCancelModal(v)}
                            >
                              Cancel Viewing
                            </button>
                          ) : (
                            <span className="field-hint">Read-only</span>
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

      <BaseModal
        open={cancellingViewing !== null}
        title="Cancel Viewing Appointment"
        titleId="cancel-viewing-title"
        busy={submitting}
        onClose={() => !submitting && setCancellingViewing(null)}
      >
        {cancellingViewing && (
          <div>
            <p>
              Cancel the scheduled viewing with <strong>{cancellingViewing.tenantName}</strong> at{" "}
              <strong>{cancellingViewing.propertyAddress}</strong> on{" "}
              <strong>
                {cancellingViewing.viewingDate} at {cancellingViewing.viewingTime}
              </strong>
              ? Cancelled viewings automatically become No-Show once the scheduled time passes.
            </p>
            <form onSubmit={handleConfirmCancel} className="form">
              <label htmlFor="cancel-viewing-notes">
                Feedback Note (Optional)
                <textarea
                  id="cancel-viewing-notes"
                  rows={3}
                  maxLength={500}
                  placeholder="Share a reason or rescheduling note for the tenant..."
                  value={cancelNotes}
                  onChange={(e) => setCancelNotes(e.target.value)}
                />
              </label>
              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-outline"
                  disabled={submitting}
                  onClick={() => setCancellingViewing(null)}
                >
                  Keep Scheduled
                </button>
                <button type="submit" className="btn btn-danger" disabled={submitting}>
                  {submitting && <InlineSpinner />}
                  {submitting ? "Cancelling..." : "Confirm Cancel Viewing"}
                </button>
              </div>
            </form>
          </div>
        )}
      </BaseModal>
    </div>
  );
};
