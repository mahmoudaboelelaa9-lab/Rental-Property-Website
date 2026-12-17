import React, { useMemo, useState } from "react";
import { EmptyState } from "../../../components/common/EmptyState";
import { ErrorState } from "../../../components/common/ErrorState";
import { PageSeo } from "../../../components/common/PageSeo";
import { Pagination } from "../../../components/common/Pagination";
import { CardGridSkeleton } from "../../../components/skeleton";
import { DEFAULT_PAGE_SIZE } from "../../../constants/pagination";
import { useAuthQuery } from "../../../hooks/useAuthQuery";
import { queryKeys } from "../../../hooks/queryKeys";
import { marketplaceApi } from "../../../services/apis/shared/MarketplaceAPIs";
import styles from "./TenantBrowseServicesPage.module.css";

export const TenantBrowseServicesPage: React.FC = () => {
  const [selectedCategory, setSelectedCategory] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);

  const catalogParams = useMemo(
    () => ({
      category: selectedCategory || undefined,
      q: appliedSearch || undefined,
      pageNumber: page,
      pageSize,
    }),
    [selectedCategory, appliedSearch, page, pageSize]
  );

  const catalogQuery = useAuthQuery(
    (signal) => marketplaceApi.getActiveCatalogPaged(catalogParams, signal),
    queryKeys.marketplace.catalog({ role: "tenant", ...catalogParams })
  );

  const allCategoriesQuery = useAuthQuery(
    (signal) => marketplaceApi.getActiveCatalog(undefined, undefined, signal),
    queryKeys.marketplace.catalog({ role: "tenant", scope: "categories" })
  );

  const packages = catalogQuery.data?.items ?? [];
  const allPackages = useMemo(() => allCategoriesQuery.data ?? [], [allCategoriesQuery.data]);

  const categories = useMemo(
    () =>
      Array.from(new Set(allPackages.map((p) => p.serviceCategory))).sort((a, b) =>
        a.localeCompare(b)
      ),
    [allPackages]
  );

  return (
    <div className={styles.pageContainer}>
      <PageSeo title="Platform Service Catalog" />
      <div className="page-header">
        <div>
          <h2>Platform Service Catalog</h2>
          <p className="subtitle">
            Browse standardized maintenance, installation, and home-care packages available through
            Sakan
            {catalogQuery.isFetching && !catalogQuery.isPending ? " · Refreshing..." : ""}
          </p>
        </div>
        <button type="button" className="btn btn-outline" onClick={catalogQuery.refetch}>
          Refresh
        </button>
      </div>

      <div className="card" style={{ marginBottom: "1.25rem" }}>
        <form
          className="toolbar"
          style={{ marginBottom: categories.length > 0 ? "0.75rem" : 0 }}
          onSubmit={(e) => {
            e.preventDefault();
            setAppliedSearch(searchInput.trim());
            setPage(1);
          }}
        >
          <input
            type="search"
            aria-label="Search service packages"
            placeholder="Search services by title, category, or description..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
          <button type="submit" className="btn btn-primary btn-sm">
            Search
          </button>
          {selectedCategory && (
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => {
                setSelectedCategory("");
                setPage(1);
              }}
            >
              Show All
            </button>
          )}
        </form>

        {categories.length > 0 && (
          <div className="category-pill-row">
            <button
              type="button"
              className={`category-pill${selectedCategory === "" ? " active" : ""}`}
              onClick={() => {
                setSelectedCategory("");
                setPage(1);
              }}
            >
              All ({allPackages.length})
            </button>
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`category-pill${selectedCategory === cat ? " active" : ""}`}
                onClick={() => {
                  setSelectedCategory(cat);
                  setPage(1);
                }}
              >
                {cat}
              </button>
            ))}
          </div>
        )}
      </div>

      {catalogQuery.isPending && !catalogQuery.data ? (
        <CardGridSkeleton count={6} variant="card" label="Loading available service packages..." />
      ) : catalogQuery.isError && !catalogQuery.data ? (
        <ErrorState
          error={catalogQuery.error}
          fallbackMessage="Failed to load service catalog."
          onRetry={catalogQuery.refetch}
        />
      ) : packages.length === 0 ? (
        <EmptyState
          title="No active service packages"
          description="No active service packages match your filter."
        />
      ) : (
        <>
          <div className="property-grid">
            {packages.map((pkg) => (
              <div key={pkg.packageId} className="card property-card">
                <div className="property-card-top">
                  <span className="district-tag">{pkg.serviceCategory}</span>
                  {pkg.estimatedTime && (
                    <span className="field-hint">Est. {pkg.estimatedTime}</span>
                  )}
                </div>

                <h3 className="property-title">{pkg.title}</h3>

                <div className="property-price">
                  {pkg.price.toLocaleString()} EGP <span>/ package</span>
                </div>

                <p className="property-desc">
                  {pkg.description || "Standardized platform service package."}
                </p>

                <div className="property-card-footer">
                  <span className="field-hint">Read-only catalog reference</span>
                  <span className="status-badge status-available">Available</span>
                </div>
              </div>
            ))}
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
  );
};
