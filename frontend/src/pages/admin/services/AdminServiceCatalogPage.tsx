import React, { useMemo, useState } from "react";
import { EmptyState } from "../../../components/common/EmptyState";
import { ErrorState } from "../../../components/common/ErrorState";
import { PageSeo } from "../../../components/common/PageSeo";
import { Pagination } from "../../../components/common/Pagination";
import { StatCardSkeleton, TableSkeleton } from "../../../components/skeleton";
import { StatusBadge } from "../../../components/StatusBadge";
import { DEFAULT_ADMIN_PAGE_SIZE } from "../../../constants/pagination";
import { useAuthQuery } from "../../../hooks/useAuthQuery";
import { useToast } from "../../../hooks/useToast";
import { queryClient } from "../../../hooks/queryClient";
import { queryKeys } from "../../../hooks/queryKeys";
import { getErrorMessage } from "../../../utils/ErrorHandling";
import { marketplaceApi } from "../../../services/apis/shared/MarketplaceAPIs";
import { ServicePackageFormModal } from "./components/ServicePackageFormModal";
import type { ServicePackage } from "../../../types/dtos/MarketplaceDtos";
import styles from "./AdminServiceCatalogPage.module.css";

export const AdminServiceCatalogPage: React.FC = () => {
  const toast = useToast();

  const [categoryFilter, setCategoryFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");
  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_ADMIN_PAGE_SIZE);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingPkg, setEditingPkg] = useState<ServicePackage | null>(null);
  const [togglingId, setTogglingId] = useState<number | null>(null);

  const filterParams = useMemo(
    () => ({
      category: categoryFilter || undefined,
      isActive: statusFilter === "all" ? undefined : statusFilter === "active",
      q: appliedSearch || undefined,
      pageNumber: page,
      pageSize,
    }),
    [categoryFilter, statusFilter, appliedSearch, page, pageSize]
  );

  const catalogQuery = useAuthQuery(
    (signal) => marketplaceApi.getAdminCatalogPaged(filterParams, signal),
    queryKeys.marketplace.adminCatalog(filterParams)
  );

  const allCatalogQuery = useAuthQuery(
    (signal) => marketplaceApi.getAdminCatalog(undefined, signal),
    queryKeys.marketplace.adminCatalog({ scope: "stats-categories" })
  );

  const packages = catalogQuery.data?.items ?? [];
  const allPackages = useMemo(() => allCatalogQuery.data ?? [], [allCatalogQuery.data]);

  const categories = useMemo(
    () =>
      Array.from(new Set(allPackages.map((p) => p.serviceCategory))).sort((a, b) =>
        a.localeCompare(b)
      ),
    [allPackages]
  );

  const stats = useMemo(() => {
    const active = allPackages.filter((p) => p.isActive).length;
    return {
      total: allPackages.length,
      active,
      inactive: allPackages.length - active,
      categories: categories.length,
    };
  }, [allPackages, categories]);

  const handleToggle = async (pkg: ServicePackage) => {
    setTogglingId(pkg.packageId);
    try {
      const updated = await marketplaceApi.togglePackage(pkg.packageId, !pkg.isActive);
      toast.success(`"${updated.title}" is now ${updated.isActive ? "Active" : "Inactive"}.`);
      await queryClient.invalidateQueries({ queryKey: queryKeys.marketplace.all });
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to toggle package availability."));
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <div className={styles.pageContainer}>
      <PageSeo title="Service Catalog Management" />
      <div className="page-header">
        <div>
          <h2>Service Catalog Management</h2>
          <p className="subtitle">
            Create, price, and activate standardized service packages for the platform marketplace
            {catalogQuery.isFetching && !catalogQuery.isPending ? " · Refreshing..." : ""}
          </p>
        </div>
        <div className="action-row">
          <button type="button" className="btn btn-outline" onClick={catalogQuery.refetch}>
            Refresh
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setEditingPkg(null);
              setModalOpen(true);
            }}
          >
            + Add Service Package
          </button>
        </div>
      </div>

      {allCatalogQuery.isPending && !allCatalogQuery.data ? (
        <div className="kpi-grid">
          <StatCardSkeleton count={4} />
        </div>
      ) : (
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
          <input
            type="search"
            aria-label="Search service packages"
            placeholder="Search by title, category, description, or admin..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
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
            onChange={(e) => {
              setStatusFilter(e.target.value as "all" | "active" | "inactive");
              setPage(1);
            }}
          >
            <option value="all">All Statuses</option>
            <option value="active">Active Only</option>
            <option value="inactive">Inactive Only</option>
          </select>
          <button type="submit" className="btn btn-primary">
            Search
          </button>
        </form>

        {catalogQuery.isPending && !catalogQuery.data ? (
          <TableSkeleton rows={6} columns={8} label="Loading service catalog..." />
        ) : catalogQuery.isError && !catalogQuery.data ? (
          <ErrorState
            error={catalogQuery.error}
            fallbackMessage="Failed to load service catalog."
            onRetry={catalogQuery.refetch}
          />
        ) : packages.length === 0 ? (
          <EmptyState
            title="No matching packages"
            description="No service packages match your current filters."
          />
        ) : (
          <>
            <div className="table-wrap">
              <table data-testid="admin-catalog-table">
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
                  {packages.map((pkg) => (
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
                            onClick={() => {
                              setEditingPkg(pkg);
                              setModalOpen(true);
                            }}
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

            {catalogQuery.data && (
              <Pagination
                page={catalogQuery.data.page}
                totalPages={catalogQuery.data.totalPages}
                totalCount={catalogQuery.data.totalCount}
                pageSize={catalogQuery.data.pageSize}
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

      <ServicePackageFormModal
        open={modalOpen}
        editingPkg={editingPkg}
        onClose={() => setModalOpen(false)}
      />
    </div>
  );
};
