import React, { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { SubBanner } from "../../../components/banner/SubBanner";
import { StatCard } from "../../../components/card/StatCard";
import { EmptyState } from "../../../components/common/EmptyState";
import { ErrorState } from "../../../components/common/ErrorState";
import { PageSeo } from "../../../components/common/PageSeo";
import { Pagination } from "../../../components/common/Pagination";
import { Layout } from "../../../components/layout/Layout";
import { ConfirmModal } from "../../../components/modal/ConfirmModal";
import { LongSection } from "../../../components/section/LongSection";
import { QuickInfoSection } from "../../../components/section/QuickInfoSection";
import { InlineSpinner, StatCardSkeleton, TableSkeleton } from "../../../components/skeleton";
import { DEFAULT_ADMIN_PAGE_SIZE } from "../../../constants/pagination";
import { useAuthQuery } from "../../../hooks/useAuthQuery";
import { useToast } from "../../../hooks/useToast";
import { queryClient } from "../../../hooks/queryClient";
import { queryKeys } from "../../../hooks/queryKeys";
import { amenityFormSchema, type AmenityFormValues } from "../../../schemas/propertySchemas";
import { AdminAmenityAPIs } from "../../../services/apis/admin/AdminAmenityAPIs";
import type { AmenityDto } from "../../../types/dtos/AmenityDtos";
import { getErrorMessage } from "../../../utils/ErrorHandling";
import styles from "./AdminAmenitiesPage.module.css";

export const AdminAmenitiesPage: React.FC = () => {
  const toast = useToast();
  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_ADMIN_PAGE_SIZE);

  const [editingAmenity, setEditingAmenity] = useState<AmenityDto | null>(null);
  const [description, setDescription] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<AmenityDto | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState("");

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<AmenityFormValues>({
    resolver: zodResolver(amenityFormSchema),
    defaultValues: { amenityName: "" },
  });

  const startEditingAmenity = (amenity: AmenityDto) => {
    setEditingAmenity(amenity);
    reset({ amenityName: amenity.name });
    setDescription(amenity.description || "");
    setActionError("");
  };

  const { data, isPending, isFetching, isError, parsedError, refetch } = useAuthQuery(
    (signal) =>
      AdminAmenityAPIs.getPaged(
        {
          search: appliedSearch || undefined,
          page,
          pageSize,
        },
        signal
      ),
    queryKeys.amenities.adminList({ appliedSearch, page, pageSize })
  );

  const items = data?.items ?? [];
  const totalCount = data?.totalCount ?? 0;
  const linkedAmenities = items.filter((a) => a.propertyCount > 0).length;
  const unlinkedAmenities = items.filter((a) => a.propertyCount === 0).length;

  const resetForm = () => {
    setEditingAmenity(null);
    reset({ amenityName: "" });
    setDescription("");
  };

  const onSaveSubmit = async (values: AmenityFormValues) => {
    setActionError("");
    const trimmedName = values.amenityName.trim();
    try {
      const payload = {
        name: trimmedName,
        description: description.trim() || null,
      };
      if (editingAmenity) {
        await AdminAmenityAPIs.update(editingAmenity.amenityId, payload);
        toast.success(`Amenity "${trimmedName}" updated successfully.`);
      } else {
        await AdminAmenityAPIs.create(payload);
        toast.success(`Amenity "${trimmedName}" created successfully.`);
      }
      resetForm();
      await queryClient.invalidateQueries({ queryKey: queryKeys.amenities.all });
    } catch (err) {
      setActionError(getErrorMessage(err, "Failed to save amenity."));
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setActionError("");
    setDeleting(true);
    try {
      await AdminAmenityAPIs.remove(deleteTarget.amenityId);
      toast.success(`Amenity "${deleteTarget.name}" deleted successfully.`);
      if (editingAmenity?.amenityId === deleteTarget.amenityId) {
        resetForm();
      }
      setDeleteTarget(null);
      await queryClient.invalidateQueries({ queryKey: queryKeys.amenities.all });
    } catch (err) {
      const msg = getErrorMessage(err, "Failed to delete amenity.");
      setActionError(msg);
      toast.error(msg);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Layout
      banner={
        <SubBanner
          title="Standard Amenities Catalog"
          subtitle="Manage platform-wide property amenities assigned by landlords to rental listings"
          primaryAction={{
            label: isFetching && !isPending ? "Refreshing..." : "Refresh",
            onClick: () => void refetch(),
          }}
        />
      }
    >
      <PageSeo
        title="Admin Amenities Catalog"
        description="Create, edit, and remove standardized rental property amenities."
      />

      {actionError && (
        <div className="alert alert-error" role="alert">
          {actionError}
        </div>
      )}

      {isPending ? (
        <StatCardSkeleton count={3} label="Loading amenity metrics..." />
      ) : (
        <div className="statsRow">
          <StatCard label="Total Amenities" value={totalCount} variant="primary" />
          <StatCard label="In Use (This Page)" value={linkedAmenities} variant="success" />
          <StatCard label="Unused (This Page)" value={unlinkedAmenities} />
        </div>
      )}

      <div className="contentGrid">
        <LongSection
          title="Amenities Directory"
          subtitle="Amenities linked to existing properties are protected from deletion"
        >
          <form
            className={styles.toolbar}
            onSubmit={(e) => {
              e.preventDefault();
              setPage(1);
              setAppliedSearch(searchInput.trim());
            }}
          >
            <input
              type="text"
              aria-label="Search amenities"
              className={styles.searchInput}
              placeholder="Search amenity name or description..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
            <button type="submit" className="btn btn-primary">
              Search
            </button>
            {appliedSearch && (
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => {
                  setSearchInput("");
                  setAppliedSearch("");
                  setPage(1);
                }}
              >
                Clear
              </button>
            )}
          </form>

          {isPending ? (
            <TableSkeleton rows={6} columns={4} label="Loading standardized amenities..." />
          ) : isError ? (
            <ErrorState error={parsedError} onRetry={() => void refetch()} />
          ) : items.length === 0 ? (
            <EmptyState
              title="No Amenities Found"
              description="No standardized amenities match your search criteria."
              actionLabel={appliedSearch ? "Clear Search" : undefined}
              onAction={
                appliedSearch
                  ? () => {
                      setSearchInput("");
                      setAppliedSearch("");
                      setPage(1);
                    }
                  : undefined
              }
            />
          ) : (
            <>
              <div className={styles.tableWrap}>
                <table>
                  <thead>
                    <tr>
                      <th>Amenity Name</th>
                      <th>Description</th>
                      <th>Properties Using</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((a) => (
                      <tr key={a.amenityId}>
                        <td>
                          <strong>{a.name}</strong>
                        </td>
                        <td>{a.description || "—"}</td>
                        <td>
                          {a.propertyCount} {a.propertyCount === 1 ? "property" : "properties"}
                        </td>
                        <td>
                          <div className="action-row">
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => startEditingAmenity(a)}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={() => setDeleteTarget(a)}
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

              <Pagination
                page={data?.page ?? page}
                totalPages={data?.totalPages ?? 1}
                totalCount={totalCount}
                pageSize={data?.pageSize ?? pageSize}
                onPageChange={setPage}
                onPageSizeChange={(nextSize) => {
                  setPage(1);
                  setPageSize(nextSize);
                }}
              />
            </>
          )}
        </LongSection>

        <QuickInfoSection
          title={editingAmenity ? `Edit: ${editingAmenity.name}` : "Add New Amenity"}
          subtitle={
            editingAmenity
              ? "Update this standardized amenity across all linked listings"
              : "Standardized amenities appear in Landlord forms and Search filters"
          }
        >
          <form onSubmit={handleSubmit(onSaveSubmit)} className={styles.form} noValidate>
            <label htmlFor="amenity-name-input" className={styles.field}>
              Amenity Name *
              <input
                id="amenity-name-input"
                maxLength={100}
                placeholder="e.g., Central AC, Balcony, Elevator"
                aria-invalid={Boolean(errors.amenityName)}
                {...register("amenityName")}
              />
              {errors.amenityName && (
                <span className="field-error" role="alert">
                  {errors.amenityName.message}
                </span>
              )}
            </label>

            <label htmlFor="amenity-desc-input" className={styles.field}>
              Description (Optional)
              <textarea
                id="amenity-desc-input"
                rows={3}
                maxLength={300}
                placeholder="Short summary for tenants and landlords..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </label>

            <div className={styles.formActions}>
              <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
                {isSubmitting && <InlineSpinner />}
                {isSubmitting ? "Saving..." : editingAmenity ? "Save Changes" : "Create Amenity"}
              </button>
              {editingAmenity && (
                <button type="button" className="btn btn-outline" onClick={resetForm}>
                  Cancel Edit
                </button>
              )}
            </div>
          </form>
        </QuickInfoSection>
      </div>

      <ConfirmModal
        open={deleteTarget != null}
        title="Delete Standardized Amenity"
        message={
          deleteTarget
            ? deleteTarget.propertyCount > 0
              ? `"${deleteTarget.name}" is currently assigned to ${deleteTarget.propertyCount} property listing(s). Attempting to delete will be blocked unless it is unlinked from all properties first.`
              : `Permanently delete the amenity "${deleteTarget.name}"? This action cannot be undone.`
            : ""
        }
        confirmLabel="Delete Amenity"
        variant="danger"
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </Layout>
  );
};
