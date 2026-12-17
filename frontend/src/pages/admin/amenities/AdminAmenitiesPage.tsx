import React, { useState } from "react";
import { SubBanner } from "../../../components/banner/SubBanner";
import { StatCard } from "../../../components/card/StatCard";
import { PageSeo } from "../../../components/common/PageSeo";
import { Pagination } from "../../../components/common/Pagination";
import { Layout } from "../../../components/layout/Layout";
import { ConfirmModal } from "../../../components/modal/ConfirmModal";
import { LongSection } from "../../../components/section/LongSection";
import { QuickInfoSection } from "../../../components/section/QuickInfoSection";
import { useAuthQuery } from "../../../hooks/useAuthQuery";
import { AdminAmenityAPIs } from "../../../services/apis/admin/AdminAmenityAPIs";
import type { AmenityDto } from "../../../types/dtos/AmenityDtos";
import { getErrorMessage } from "../../../utils/ErrorHandling";
import styles from "./AdminAmenitiesPage.module.css";

export const AdminAmenitiesPage: React.FC = () => {
  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const [editingAmenity, setEditingAmenity] = useState<AmenityDto | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<AmenityDto | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [actionError, setActionError] = useState("");
  const [success, setSuccess] = useState("");

  const { data, loading, error, refetch } = useAuthQuery(
    (signal) =>
      AdminAmenityAPIs.getPaged(
        {
          search: appliedSearch || undefined,
          page,
          pageSize,
        },
        signal
      ),
    [appliedSearch, page, pageSize]
  );

  const items = data?.items ?? [];
  const totalCount = data?.totalCount ?? 0;
  const linkedAmenities = items.filter((a) => a.propertyCount > 0).length;
  const unlinkedAmenities = items.filter((a) => a.propertyCount === 0).length;

  const resetForm = () => {
    setEditingAmenity(null);
    setName("");
    setDescription("");
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError("");
    setSuccess("");

    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      setActionError("Amenity name must be at least 2 characters.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: trimmedName,
        description: description.trim() || null,
      };
      if (editingAmenity) {
        await AdminAmenityAPIs.update(editingAmenity.amenityId, payload);
        setSuccess(`Amenity "${trimmedName}" updated successfully.`);
      } else {
        await AdminAmenityAPIs.create(payload);
        setSuccess(`Amenity "${trimmedName}" created successfully.`);
      }
      resetForm();
      await refetch();
    } catch (err) {
      setActionError(getErrorMessage(err, "Failed to save amenity."));
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setActionError("");
    setSuccess("");
    setDeleting(true);
    try {
      await AdminAmenityAPIs.remove(deleteTarget.amenityId);
      setSuccess(`Amenity "${deleteTarget.name}" deleted successfully.`);
      if (editingAmenity?.amenityId === deleteTarget.amenityId) {
        resetForm();
      }
      setDeleteTarget(null);
      await refetch();
    } catch (err) {
      setActionError(getErrorMessage(err, "Failed to delete amenity."));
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
          primaryAction={{ label: "Refresh", onClick: () => void refetch() }}
        />
      }
    >
      <PageSeo
        title="Admin Amenities Catalog"
        description="Create, edit, and remove standardized rental property amenities."
      />

      {error && <div className="alert alert-error">{error}</div>}
      {actionError && <div className="alert alert-error">{actionError}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <div className="statsRow">
        <StatCard label="Total Amenities" value={totalCount} variant="primary" />
        <StatCard label="In Use (This Page)" value={linkedAmenities} variant="success" />
        <StatCard label="Unused (This Page)" value={unlinkedAmenities} />
      </div>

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

          {loading ? (
            <p className={styles.emptyText}>Loading standardized amenities...</p>
          ) : items.length === 0 ? (
            <p className={styles.emptyText}>No standardized amenities found.</p>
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
                          {a.propertyCount}{" "}
                          {a.propertyCount === 1 ? "property" : "properties"}
                        </td>
                        <td>
                          <div className="action-row">
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => {
                                setEditingAmenity(a);
                                setName(a.name);
                                setDescription(a.description || "");
                                setActionError("");
                                setSuccess("");
                              }}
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
          <form onSubmit={handleSave} className={styles.form} noValidate>
            <label className={styles.field}>
              Amenity Name *
              <input
                required
                maxLength={100}
                placeholder="e.g., Central AC, Balcony, Elevator"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>

            <label className={styles.field}>
              Description (Optional)
              <textarea
                rows={3}
                maxLength={300}
                placeholder="Short summary for tenants and landlords..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </label>

            <div className={styles.formActions}>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving
                  ? "Saving..."
                  : editingAmenity
                  ? "Save Changes"
                  : "Create Amenity"}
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
