import React, { useEffect, useMemo, useState } from "react";
import { extractErrorMessage } from "../../../api/axiosClient";
import { StatusBadge } from "../../../components/StatusBadge";
import {
  MAX_NUMERIC_VALUE,
  blockInvalidNumericKeys,
  validateNumberRange,
} from "../../../utils/validation";
import { marketplaceApi } from "../api";
import type { ServicePackage } from "../types";

const SUGGESTED_CATEGORIES = [
  "Plumbing",
  "Electrical",
  "HVAC",
  "Cleaning",
  "Furniture",
  "Decoration",
  "Painting",
  "Appliance Repair",
  "General Maintenance",
];

export const AdminServiceCatalogPage: React.FC = () => {
  const [packages, setPackages] = useState<ServicePackage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [categoryFilter, setCategoryFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");
  const [searchQuery, setSearchQuery] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingPkg, setEditingPkg] = useState<ServicePackage | null>(null);
  const [title, setTitle] = useState("");
  const [serviceCategory, setServiceCategory] = useState("");
  const [estimatedTime, setEstimatedTime] = useState("");
  const [price, setPrice] = useState("");
  const [description, setDescription] = useState("");
  const [isActiveOnCreate, setIsActiveOnCreate] = useState(true);
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState<number | null>(null);

  const fetchPackages = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await marketplaceApi.getAdminCatalog();
      setPackages(data);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load service catalog."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPackages();
  }, []);

  const categories = useMemo(
    () =>
      Array.from(new Set(packages.map((p) => p.serviceCategory))).sort((a, b) =>
        a.localeCompare(b)
      ),
    [packages]
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return packages.filter((p) => {
      if (categoryFilter && p.serviceCategory.toLowerCase() !== categoryFilter.toLowerCase()) {
        return false;
      }
      if (statusFilter === "active" && !p.isActive) return false;
      if (statusFilter === "inactive" && p.isActive) return false;
      if (q) {
        const hay = `${p.title} ${p.serviceCategory} ${p.description ?? ""} ${p.estimatedTime ?? ""} ${p.adminName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [packages, categoryFilter, statusFilter, searchQuery]);

  const stats = useMemo(() => {
    const active = packages.filter((p) => p.isActive).length;
    return {
      total: packages.length,
      active,
      inactive: packages.length - active,
      categories: categories.length,
    };
  }, [packages, categories]);

  const openCreateModal = () => {
    setEditingPkg(null);
    setTitle("");
    setServiceCategory("");
    setEstimatedTime("");
    setPrice("");
    setDescription("");
    setIsActiveOnCreate(true);
    setError("");
    setSuccess("");
    setModalOpen(true);
  };

  const openEditModal = (pkg: ServicePackage) => {
    setEditingPkg(pkg);
    setTitle(pkg.title);
    setServiceCategory(pkg.serviceCategory);
    setEstimatedTime(pkg.estimatedTime || "");
    setPrice(String(pkg.price));
    setDescription(pkg.description || "");
    setError("");
    setSuccess("");
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!title.trim() || !serviceCategory.trim()) {
      setError("Title and service category are required.");
      return;
    }

    const priceErr = validateNumberRange(price, "Price", 0.01, MAX_NUMERIC_VALUE, {
      required: true,
    });
    if (priceErr) {
      setError(priceErr);
      return;
    }

    setSaving(true);
    try {
      if (editingPkg) {
        await marketplaceApi.updatePackage(editingPkg.packageId, {
          title: title.trim(),
          serviceCategory: serviceCategory.trim(),
          estimatedTime: estimatedTime.trim() || null,
          price: Number(price),
          description: description.trim() || null,
        });
        setSuccess(`Service package "${title.trim()}" updated successfully.`);
      } else {
        await marketplaceApi.createPackage({
          title: title.trim(),
          serviceCategory: serviceCategory.trim(),
          estimatedTime: estimatedTime.trim() || null,
          price: Number(price),
          description: description.trim() || null,
          isActive: isActiveOnCreate,
        });
        setSuccess(`Service package "${title.trim()}" added to the catalog.`);
      }
      setModalOpen(false);
      await fetchPackages();
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to save service package."));
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (pkg: ServicePackage) => {
    setError("");
    setSuccess("");
    setTogglingId(pkg.packageId);
    try {
      const updated = await marketplaceApi.togglePackage(pkg.packageId, !pkg.isActive);
      setPackages((prev) =>
        prev.map((item) => (item.packageId === pkg.packageId ? updated : item))
      );
      setSuccess(
        `"${updated.title}" is now ${updated.isActive ? "Active" : "Inactive"}.`
      );
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to toggle package availability."));
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h2>Service Catalog Management</h2>
          <p className="subtitle">
            Create, price, and activate standardized service packages for the platform marketplace
          </p>
        </div>
        <div className="action-row">
          <button type="button" className="btn btn-outline" onClick={fetchPackages}>
            Refresh
          </button>
          <button type="button" className="btn btn-primary" onClick={openCreateModal}>
            + Add Service Package
          </button>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Total Packages</div>
          <div className="kpi-value">{stats.total}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Active Packages</div>
          <div className="kpi-value" style={{ color: "var(--badge-green-text)" }}>
            {stats.active}
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Inactive Packages</div>
          <div className="kpi-value" style={{ color: "var(--badge-red-text)" }}>
            {stats.inactive}
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Categories</div>
          <div className="kpi-value">{stats.categories}</div>
        </div>
      </div>

      <div className="card">
        <div className="toolbar">
          <input
            type="text"
            placeholder="Search by title, category, description, or admin..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as "all" | "active" | "inactive")}
          >
            <option value="all">All Statuses</option>
            <option value="active">Active Only</option>
            <option value="inactive">Inactive Only</option>
          </select>
        </div>

        {loading ? (
          <p>Loading service catalog...</p>
        ) : filtered.length === 0 ? (
          <p className="subtitle" style={{ margin: 0 }}>
            No service packages match your current filters.
          </p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Package</th>
                  <th>Category</th>
                  <th>Est. Time</th>
                  <th>Price</th>
                  <th>Orders</th>
                  <th>Added By</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((pkg) => (
                  <tr key={pkg.packageId}>
                    <td>
                      <strong>{pkg.title}</strong>
                      {pkg.description && <div className="field-hint">{pkg.description}</div>}
                    </td>
                    <td>
                      <span className="district-tag">{pkg.serviceCategory}</span>
                    </td>
                    <td>{pkg.estimatedTime || "—"}</td>
                    <td>
                      <strong>{pkg.price.toLocaleString()} EGP</strong>
                    </td>
                    <td>{pkg.orderUsageCount}</td>
                    <td>
                      {pkg.adminName}
                      <div className="field-hint">{pkg.addedDate}</div>
                    </td>
                    <td>
                      <StatusBadge status={pkg.isActive ? "Active" : "Inactive"} />
                    </td>
                    <td>
                      <div className="action-row">
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => openEditModal(pkg)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className={`btn btn-sm ${pkg.isActive ? "btn-warning" : "btn-success"}`}
                          disabled={togglingId === pkg.packageId}
                          onClick={() => handleToggle(pkg)}
                        >
                          {togglingId === pkg.packageId
                            ? "Updating..."
                            : pkg.isActive
                            ? "Deactivate"
                            : "Activate"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalOpen && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={() => !saving && setModalOpen(false)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h3>{editingPkg ? "Edit Service Package" : "Add Service Package"}</h3>
            <p className="subtitle" style={{ marginBottom: "1rem" }}>
              Configure standardized pricing and details for Landlords and Tenants.
            </p>

            <form onSubmit={handleSave} className="form">
              <label>
                Package Title *
                <input
                  required
                  maxLength={120}
                  placeholder="e.g., Full AC Deep Cleaning & Gas Check"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </label>

              <div className="form-row">
                <label>
                  Category *
                  <input
                    required
                    maxLength={80}
                    list="service-category-suggestions"
                    placeholder="e.g., HVAC, Plumbing"
                    value={serviceCategory}
                    onChange={(e) => setServiceCategory(e.target.value)}
                  />
                  <datalist id="service-category-suggestions">
                    {SUGGESTED_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat} />
                    ))}
                  </datalist>
                </label>

                <label>
                  Price (EGP) *
                  <input
                    type="number"
                    required
                    min={0.01}
                    max={MAX_NUMERIC_VALUE}
                    step="0.01"
                    placeholder="e.g., 850"
                    value={price}
                    onKeyDown={(e) => blockInvalidNumericKeys(e, true)}
                    onChange={(e) => setPrice(e.target.value)}
                  />
                </label>
              </div>

              <label>
                Estimated Time
                <input
                  maxLength={50}
                  placeholder="e.g., 2-3 hours, Same day"
                  value={estimatedTime}
                  onChange={(e) => setEstimatedTime(e.target.value)}
                />
              </label>

              <label>
                Description
                <textarea
                  rows={3}
                  maxLength={500}
                  placeholder="Scope of work included in this package..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </label>

              {!editingPkg && (
                <label className="checkbox-item">
                  <input
                    type="checkbox"
                    checked={isActiveOnCreate}
                    onChange={(e) => setIsActiveOnCreate(e.target.checked)}
                  />
                  <span>Publish immediately as Active in marketplace</span>
                </label>
              )}

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-outline"
                  disabled={saving}
                  onClick={() => setModalOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? "Saving..." : editingPkg ? "Update Package" : "Create Package"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
