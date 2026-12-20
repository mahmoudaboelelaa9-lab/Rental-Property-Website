import React, { useMemo, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { EmptyState } from "../../../components/common/EmptyState";
import { ErrorState } from "../../../components/common/ErrorState";
import { PageSeo } from "../../../components/common/PageSeo";
import { Pagination } from "../../../components/common/Pagination";
import { CardGridSkeleton } from "../../../components/skeleton";
import { DEFAULT_PAGE_SIZE } from "../../../constants/pagination";
import { ROUTES } from "../../../constants/routes";
import { useAuthQuery } from "../../../hooks/useAuthQuery";
import { useToast } from "../../../hooks/useToast";
import { queryClient } from "../../../hooks/queryClient";
import { queryKeys } from "../../../hooks/queryKeys";
import { getErrorMessage } from "../../../utils/ErrorHandling";
import { validateNumberRange } from "../../../utils/validation";
import { marketplaceApi } from "../../../services/apis/shared/MarketplaceAPIs";
import { type CartEntry, MarketplaceCartDrawer } from "./components/MarketplaceCartDrawer";
import type { ServicePackage } from "../../../types/dtos/MarketplaceDtos";
import styles from "./LandlordServiceMarketplacePage.module.css";

export const LandlordServiceMarketplacePage: React.FC = () => {
  const navigate = useNavigate();
  const toast = useToast();

  const [selectedCategory, setSelectedCategory] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);

  const [cart, setCart] = useState<CartEntry[]>([]);
  const [selectedMaintenanceReqId, setSelectedMaintenanceReqId] = useState("");
  const [submitting, setSubmitting] = useState(false);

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
    queryKeys.marketplace.catalog(catalogParams)
  );

  const allCategoriesQuery = useAuthQuery(
    (signal) => marketplaceApi.getActiveCatalog(undefined, undefined, signal),
    queryKeys.marketplace.catalog({ scope: "categories" })
  );

  const maintQuery = useAuthQuery(
    (signal) => marketplaceApi.getLinkableMaintenanceRequests(signal),
    queryKeys.marketplace.orderMaintenanceOptions()
  );

  const packages = catalogQuery.data?.items ?? [];
  const allPackages = useMemo(() => allCategoriesQuery.data ?? [], [allCategoriesQuery.data]);
  const maintenanceOptions = maintQuery.data ?? [];

  const categories = useMemo(
    () =>
      Array.from(new Set(allPackages.map((p) => p.serviceCategory))).sort((a, b) =>
        a.localeCompare(b)
      ),
    [allPackages]
  );

  const addToCart = (pkg: ServicePackage) => {
    setCart((prev) => {
      const existing = prev.find((c) => c.pkg.packageId === pkg.packageId);
      if (existing) {
        return prev.map((c) =>
          c.pkg.packageId === pkg.packageId ? { ...c, quantity: Math.min(1000, c.quantity + 1) } : c
        );
      }
      return [...prev, { pkg, quantity: 1 }];
    });
  };

  const updateCartQuantity = (packageId: number, rawQty: number) => {
    const qty = Math.max(1, Math.min(1000, Math.floor(rawQty || 1)));
    setCart((prev) =>
      prev.map((c) => (c.pkg.packageId === packageId ? { ...c, quantity: qty } : c))
    );
  };

  const removeFromCart = (packageId: number) => {
    setCart((prev) => prev.filter((c) => c.pkg.packageId !== packageId));
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) {
      toast.warning("Add at least one service package to your cart before placing an order.");
      return;
    }

    for (const item of cart) {
      const qtyErr = validateNumberRange(
        String(item.quantity),
        `${item.pkg.title} quantity`,
        1,
        1000,
        { required: true, integer: true }
      );
      if (qtyErr) {
        toast.warning(qtyErr);
        return;
      }
    }

    setSubmitting(true);
    try {
      await marketplaceApi.createOrder({
        maintenanceReqId: selectedMaintenanceReqId ? Number(selectedMaintenanceReqId) : null,
        items: cart.map((c) => ({
          packageId: c.pkg.packageId,
          quantity: c.quantity,
        })),
      });
      setCart([]);
      setSelectedMaintenanceReqId("");
      toast.success("Service order placed successfully!");
      await queryClient.invalidateQueries({ queryKey: queryKeys.marketplace.all });
      await queryClient.invalidateQueries({ queryKey: queryKeys.maintenance.all });
      navigate(ROUTES.LANDLORD.ORDERS);
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to place service order."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={styles.pageContainer}>
      <PageSeo title="Service Marketplace & Orders" />
      <div className="page-header">
        <div>
          <h2>Service Marketplace & Orders</h2>
          <p className="subtitle">
            Order standardized property services and optionally link them to open maintenance
            requests
            {catalogQuery.isFetching && !catalogQuery.isPending ? " · Refreshing..." : ""}
          </p>
        </div>
        <button type="button" className="btn btn-outline" onClick={catalogQuery.refetch}>
          Refresh
        </button>
      </div>

      <div className="subnav-links" aria-label="Marketplace navigation">
        <NavLink
          to={ROUTES.LANDLORD.MARKETPLACE}
          className={({ isActive }) => `subnav-link${isActive ? " active" : ""}`}
        >
          Service Marketplace
        </NavLink>
        <NavLink
          to={ROUTES.LANDLORD.ORDERS}
          className={({ isActive }) => `subnav-link${isActive ? " active" : ""}`}
        >
          My Service Orders
        </NavLink>
      </div>

      <div className="marketplace-layout">
        <div>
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
                placeholder="Search service packages..."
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
                  All Categories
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
            <CardGridSkeleton count={6} variant="card" label="Loading marketplace services..." />
          ) : catalogQuery.isError && !catalogQuery.data ? (
            <ErrorState
              error={catalogQuery.error}
              fallbackMessage="Failed to load service marketplace."
              onRetry={catalogQuery.refetch}
            />
          ) : packages.length === 0 ? (
            <EmptyState
              title="No active packages"
              description="No active service packages match your filter."
            />
          ) : (
            <>
              <div className="property-grid">
                {packages.map((pkg) => {
                  const inCart = cart.find((c) => c.pkg.packageId === pkg.packageId);
                  return (
                    <div key={pkg.packageId} className="card property-card">
                      <div className="property-card-top">
                        <span className="district-tag">{pkg.serviceCategory}</span>
                        {pkg.estimatedTime && (
                          <span className="field-hint">Est. {pkg.estimatedTime}</span>
                        )}
                      </div>

                      <h3 className="property-title">{pkg.title}</h3>

                      <div className="property-price">
                        {pkg.price.toLocaleString()} EGP <span>/ unit</span>
                      </div>

                      <p className="property-desc">
                        {pkg.description || "Standardized property service package."}
                      </p>

                      <div className="property-card-footer">
                        {inCart ? (
                          <span className="status-badge status-confirmed">
                            In Cart: {inCart.quantity}
                          </span>
                        ) : (
                          <span className="field-hint">Ready to order</span>
                        )}
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => addToCart(pkg)}
                        >
                          {inCart ? "+ Add Another" : "+ Add to Cart"}
                        </button>
                      </div>
                    </div>
                  );
                })}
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

        <MarketplaceCartDrawer
          cart={cart}
          maintenanceOptions={maintenanceOptions}
          selectedMaintenanceReqId={selectedMaintenanceReqId}
          submitting={submitting}
          onChangeMaintenanceReqId={setSelectedMaintenanceReqId}
          onUpdateQuantity={updateCartQuantity}
          onRemoveFromCart={removeFromCart}
          onClearCart={() => setCart([])}
          onSubmitOrder={handlePlaceOrder}
        />
      </div>
    </div>
  );
};
