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
import { propertiesApi } from "../../../services/apis/shared/PropertyAPIs";
import type { PropertyItem } from "../../../types/dtos/PropertyDtos";
import styles from "./LandlordPropertiesPage.module.css";

export const LandlordPropertiesPage: React.FC = () => {
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [deleteTarget, setDeleteTarget] = useState<PropertyItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const params = useMemo(() => ({ pageNumber: page, pageSize }), [page, pageSize]);

  const { data, isPending, isFetching, isError, error, refetch } = useAuthQuery(
    (signal) => propertiesApi.getLandlordPropertiesPaged(params, signal),
    queryKeys.properties.landlordList(params)
  );

  const properties = data?.items ?? [];

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await propertiesApi.removeLandlordProperty(deleteTarget.propertyId);
      toast.success(`Property "${deleteTarget.address}" deleted successfully.`);
      setDeleteTarget(null);
      await queryClient.invalidateQueries({ queryKey: queryKeys.properties.all });
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to delete property."));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className={styles.pageContainer}>
      <PageSeo title="My Properties" />
      <div className="page-header">
        <div>
          <h2>My Properties</h2>
          <p className="subtitle">
            Manage your rental listings and track approval status
            {isFetching && !isPending ? " · Refreshing..." : ""}
          </p>
        </div>
        <Link to={ROUTES.LANDLORD.PROPERTY_NEW} className="btn btn-primary">
          + Add Property
        </Link>
      </div>

      <div className="card">
        {isPending && !data ? (
          <TableSkeleton rows={5} columns={6} label="Loading your properties..." />
        ) : isError && !data ? (
          <ErrorState
            error={error}
            fallbackMessage="Failed to load your properties."
            onRetry={refetch}
          />
        ) : properties.length === 0 ? (
          <EmptyState
            title="No listed properties yet"
            description='You have not listed any properties yet. Click "+ Add Property" to get started.'
            actionLabel="+ Add Property"
            actionTo={ROUTES.LANDLORD.PROPERTY_NEW}
          />
        ) : (
          <>
            <div className="table-wrap">
              <table data-testid="landlord-properties-table">
                <thead>
                  <tr>
                    <th>Address</th>
                    <th>District</th>
                    <th>Price</th>
                    <th>Specs</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {properties.map((p) => (
                    <tr key={p.propertyId}>
                      <td>
                        <Link to={ROUTES.PROPERTY_DETAIL(p.propertyId)}>{p.address}</Link>
                      </td>
                      <td>{p.district}</td>
                      <td>{p.price.toLocaleString()} EGP</td>
                      <td>
                        {p.roomsCount}R / {p.bathroomsCount}B / {p.size}m²
                      </td>
                      <td>
                        <StatusBadge status={p.status} />
                      </td>
                      <td>
                        <div className="action-row">
                          <Link
                            to={ROUTES.LANDLORD.PROPERTY_EDIT(p.propertyId)}
                            className="btn btn-outline btn-sm"
                          >
                            Edit
                          </Link>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => setDeleteTarget(p)}
                          >
                            Delete
                          </button>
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
        open={deleteTarget !== null}
        title="Delete Property"
        message={
          deleteTarget
            ? `Are you sure you want to permanently delete "${deleteTarget.address}"?`
            : ""
        }
        confirmLabel="Delete Property"
        variant="danger"
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
};
