import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { EmptyState } from "../../../components/common/EmptyState";
import { ErrorState } from "../../../components/common/ErrorState";
import { PageSeo } from "../../../components/common/PageSeo";
import { Pagination } from "../../../components/common/Pagination";
import { InlineSpinner, TableSkeleton } from "../../../components/skeleton";
import { StatusBadge } from "../../../components/StatusBadge";
import { DEFAULT_ADMIN_PAGE_SIZE } from "../../../constants/pagination";
import { ROUTES } from "../../../constants/routes";
import { VIEWING_STATUSES } from "../../../constants/statuses";
import { useAuthQuery } from "../../../hooks/useAuthQuery";
import { useToast } from "../../../hooks/useToast";
import { queryClient } from "../../../hooks/queryClient";
import { queryKeys } from "../../../hooks/queryKeys";
import { getErrorMessage } from "../../../utils/ErrorHandling";
import { viewingsApi } from "../../../services/apis/shared/ViewingAPIs";
import type { PropertyViewing, ViewingStatus } from "../../../types/dtos/ViewingDtos";
import styles from "./AdminViewingsPage.module.css";

export const AdminViewingsPage: React.FC = () => {
  const toast = useToast();
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_ADMIN_PAGE_SIZE);

  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editStatus, setEditStatus] = useState<ViewingStatus>("Completed");
  const [editNotes, setEditNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const params = useMemo(
    () => ({
      status: statusFilter || undefined,
      pageNumber: page,
      pageSize,
    }),
    [statusFilter, page, pageSize]
  );

  const { data, isPending, isFetching, isError, error, refetch } = useAuthQuery(
    (signal) => viewingsApi.getAdminViewingsPaged(params, signal),
    queryKeys.viewings.admin(params)
  );

  const viewings = data?.items ?? [];

  const handleSave = async (v: PropertyViewing) => {
    setSaving(true);
    try {
      await viewingsApi.updateAdminViewing(v.propertyId, v.tenantId, v.viewingDate, {
        status: editStatus,
        feedbackNotes: editNotes,
      });
      toast.success("Viewing appointment updated.");
      setEditingKey(null);
      await queryClient.invalidateQueries({ queryKey: queryKeys.viewings.all });
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to update viewing."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={styles.pageContainer}>
      <PageSeo title="All Property Viewings" />
      <div className="page-header">
        <div>
          <h2>All Property Viewings</h2>
          <p className="subtitle">
            Platform-wide viewing appointments overview and oversight
            {isFetching && !isPending ? " · Refreshing..." : ""}
          </p>
        </div>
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
          <TableSkeleton rows={6} columns={7} label="Loading viewings..." />
        ) : isError && !data ? (
          <ErrorState
            error={error}
            fallbackMessage="Failed to load viewing appointments."
            onRetry={refetch}
          />
        ) : viewings.length === 0 ? (
          <EmptyState
            title="No viewing appointments found"
            description="No viewing appointments match the selected status filter."
          />
        ) : (
          <>
            <div className="table-wrap">
              <table data-testid="admin-viewings-table">
                <thead>
                  <tr>
                    <th>Property</th>
                    <th>Tenant</th>
                    <th>Landlord</th>
                    <th>Date & Time</th>
                    <th>Status</th>
                    <th>Notes</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {viewings.map((v) => {
                    const key = `${v.propertyId}-${v.tenantId}-${v.viewingDate}`;
                    const isEditing = editingKey === key;

                    return (
                      <tr key={key}>
                        <td>
                          <Link to={ROUTES.PROPERTY_DETAIL(v.propertyId)}>{v.propertyAddress}</Link>
                          <div className="field-hint">{v.propertyDistrict}</div>
                        </td>
                        <td>
                          <Link to={ROUTES.USER_PROFILE(v.tenantId)}>{v.tenantName}</Link>
                        </td>
                        <td>
                          <Link to={ROUTES.USER_PROFILE(v.landlordId)}>{v.landlordName}</Link>
                        </td>
                        <td>
                          {v.viewingDate}
                          <div className="field-hint">{v.viewingTime}</div>
                        </td>
                        <td>
                          {isEditing ? (
                            <select
                              aria-label="Edit viewing status"
                              value={editStatus}
                              onChange={(e) => setEditStatus(e.target.value as ViewingStatus)}
                            >
                              {VIEWING_STATUSES.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <StatusBadge status={v.status} />
                          )}
                        </td>
                        <td>
                          {isEditing ? (
                            <input
                              aria-label="Edit feedback notes"
                              value={editNotes}
                              onChange={(e) => setEditNotes(e.target.value)}
                              placeholder="Notes..."
                            />
                          ) : (
                            v.feedbackNotes || "—"
                          )}
                        </td>
                        <td>
                          {isEditing ? (
                            <div className="action-row">
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                disabled={saving}
                                onClick={() => handleSave(v)}
                              >
                                {saving && <InlineSpinner />}
                                Save
                              </button>
                              <button
                                type="button"
                                className="btn btn-outline btn-sm"
                                disabled={saving}
                                onClick={() => setEditingKey(null)}
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => {
                                setEditingKey(key);
                                setEditStatus(v.status);
                                setEditNotes(v.feedbackNotes || "");
                              }}
                            >
                              Update
                            </button>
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
    </div>
  );
};
