import React, { useEffect, useMemo, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { extractErrorMessage } from "../../../api/axiosClient";
import {
  blockInvalidNumericKeys,
  validateNumberRange,
} from "../../../utils/validation";
import { marketplaceApi } from "../api";
import type { LandlordMaintenanceOption, ServicePackage } from "../types";

interface CartEntry {
  pkg: ServicePackage;
  quantity: number;
}

export const LandlordServiceMarketplacePage: React.FC = () => {
  const navigate = useNavigate();

  const [packages, setPackages] = useState<ServicePackage[]>([]);
  const [maintenanceOptions, setMaintenanceOptions] = useState<LandlordMaintenanceOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [selectedCategory, setSelectedCategory] = useState("");
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState<CartEntry[]>([]);
  const [selectedMaintenanceReqId, setSelectedMaintenanceReqId] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    setError("");
    try {
      const [catalogData, maintData] = await Promise.all([
        marketplaceApi.getActiveCatalog(),
        marketplaceApi.getLinkableMaintenanceRequests().catch(() => []),
      ]);
      setPackages(catalogData);
      setMaintenanceOptions(maintData);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load service marketplace."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const categories = useMemo(
    () =>
      Array.from(new Set(packages.map((p) => p.serviceCategory))).sort((a, b) =>
        a.localeCompare(b)
      ),
    [packages]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return packages.filter((p) => {
      if (selectedCategory && p.serviceCategory !== selectedCategory) return false;
      if (q) {
        const hay = `${p.title} ${p.serviceCategory} ${p.description ?? ""} ${p.estimatedTime ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [packages, selectedCategory, search]);

  const addToCart = (pkg: ServicePackage) => {
    setError("");
    setSuccess("");
    setCart((prev) => {
      const existing = prev.find((c) => c.pkg.packageId === pkg.packageId);
      if (existing) {
        return prev.map((c) =>
          c.pkg.packageId === pkg.packageId
            ? { ...c, quantity: Math.min(1000, c.quantity + 1) }
            : c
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

  const cartTotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.pkg.price * item.quantity, 0),
    [cart]
  );

  const totalCartUnits = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (cart.length === 0) {
      setError("Add at least one service package to your cart before placing an order.");
      return;
    }

    for (const item of cart) {
      const qtyErr = validateNumberRange(String(item.quantity), `${item.pkg.title} quantity`, 1, 1000, {
        required: true,
        integer: true,
      });
      if (qtyErr) {
        setError(qtyErr);
        return;
      }
    }

    setSubmitting(true);
    try {
      await marketplaceApi.createOrder({
        maintenanceReqId: selectedMaintenanceReqId
          ? Number(selectedMaintenanceReqId)
          : null,
        items: cart.map((c) => ({
          packageId: c.pkg.packageId,
          quantity: c.quantity,
        })),
      });
      setCart([]);
      setSelectedMaintenanceReqId("");
      setSuccess("Service order placed successfully! View and manage it in My Service Orders.");
      const updatedMaint = await marketplaceApi
        .getLinkableMaintenanceRequests()
        .catch(() => []);
      setMaintenanceOptions(updatedMaint);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to place service order."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h2>Service Marketplace & Orders</h2>
          <p className="subtitle">
            Order standardized property services and optionally link them to open maintenance requests
          </p>
        </div>
        <button type="button" className="btn btn-outline" onClick={fetchData}>
          Refresh
        </button>
      </div>

      <div className="subnav-links" aria-label="Marketplace navigation">
        <NavLink
          to="/landlord/marketplace"
          className={({ isActive }) => `subnav-link${isActive ? " active" : ""}`}
        >
          Service Marketplace
        </NavLink>
        <NavLink
          to="/landlord/orders"
          className={({ isActive }) => `subnav-link${isActive ? " active" : ""}`}
        >
          My Service Orders
        </NavLink>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && (
        <div className="alert alert-success" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.75rem", flexWrap: "wrap" }}>
          <span>{success}</span>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => navigate("/landlord/orders")}
          >
            Go to My Orders →
          </button>
        </div>
      )}

      <div className="marketplace-layout">
        <div>
          <div className="card" style={{ marginBottom: "1.25rem" }}>
            <div className="toolbar" style={{ marginBottom: categories.length > 0 ? "0.75rem" : 0 }}>
              <input
                type="text"
                placeholder="Search service packages..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {selectedCategory && (
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setSelectedCategory("")}
                >
                  All Categories
                </button>
              )}
            </div>

            {categories.length > 0 && (
              <div className="category-pill-row">
                <button
                  type="button"
                  className={`category-pill${selectedCategory === "" ? " active" : ""}`}
                  onClick={() => setSelectedCategory("")}
                >
                  All ({packages.length})
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    className={`category-pill${selectedCategory === cat ? " active" : ""}`}
                    onClick={() => setSelectedCategory(cat)}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            )}
          </div>

          {loading ? (
            <div className="card">
              <p>Loading marketplace services...</p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="card">
              <p className="subtitle" style={{ margin: 0 }}>
                No active service packages match your filter.
              </p>
            </div>
          ) : (
            <div className="property-grid">
              {filtered.map((pkg) => {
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
          )}
        </div>

        <aside className="card cart-drawer" aria-label="Service order cart">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.75rem" }}>
            <h3 style={{ margin: 0 }}>Order Cart ({totalCartUnits})</h3>
            {cart.length > 0 && (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => setCart([])}
              >
                Clear
              </button>
            )}
          </div>

          {cart.length === 0 ? (
            <p className="subtitle" style={{ margin: "0.5rem 0 0" }}>
              Select one or more service packages from the catalog to build an order.
            </p>
          ) : (
            <form onSubmit={handlePlaceOrder} className="form">
              <div className="cart-items-list">
                {cart.map(({ pkg, quantity }) => (
                  <div key={pkg.packageId} className="cart-item-row">
                    <div style={{ minWidth: 0 }}>
                      <strong>{pkg.title}</strong>
                      <div className="field-hint">
                        {pkg.serviceCategory} · {pkg.price.toLocaleString()} EGP each
                      </div>
                    </div>
                    <div className="cart-qty-controls">
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        aria-label={`Decrease ${pkg.title} quantity`}
                        onClick={() =>
                          quantity > 1
                            ? updateCartQuantity(pkg.packageId, quantity - 1)
                            : removeFromCart(pkg.packageId)
                        }
                      >
                        −
                      </button>
                      <input
                        type="number"
                        min={1}
                        max={1000}
                        aria-label={`${pkg.title} quantity`}
                        value={quantity}
                        onKeyDown={(e) => blockInvalidNumericKeys(e, false)}
                        onChange={(e) =>
                          updateCartQuantity(pkg.packageId, Number(e.target.value))
                        }
                        style={{ width: "62px", textAlign: "center", padding: "0.35rem" }}
                      />
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        aria-label={`Increase ${pkg.title} quantity`}
                        onClick={() => updateCartQuantity(pkg.packageId, quantity + 1)}
                      >
                        +
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        aria-label={`Remove ${pkg.title}`}
                        onClick={() => removeFromCart(pkg.packageId)}
                      >
                        ×
                      </button>
                    </div>
                    <div style={{ textAlign: "right", fontWeight: 600 }}>
                      {(pkg.price * quantity).toLocaleString()} EGP
                    </div>
                  </div>
                ))}
              </div>

              <label>
                Link Maintenance Request (Optional)
                <select
                  value={selectedMaintenanceReqId}
                  onChange={(e) => setSelectedMaintenanceReqId(e.target.value)}
                >
                  <option value="">Standalone Service Order (No Maintenance Link)</option>
                  {maintenanceOptions.map((m) => (
                    <option key={m.reqId} value={m.reqId}>
                      {m.propertyAddress} ({m.district}) — {m.description.slice(0, 45)} [{m.status}]
                    </option>
                  ))}
                </select>
                <span className="field-hint">
                  When the order is marked Completed, the total is automatically logged into your Property Expenses.
                </span>
              </label>

              <div className="cart-summary-box">
                <span>Order Total</span>
                <strong>{cartTotal.toLocaleString()} EGP</strong>
              </div>

              <button type="submit" className="btn btn-primary full-width" disabled={submitting}>
                {submitting ? "Placing Order..." : "Place Service Order"}
              </button>
            </form>
          )}
        </aside>
      </div>
    </div>
  );
};
