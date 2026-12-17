import React from "react";
import { InlineSpinner } from "../../../../components/skeleton";
import { blockInvalidNumericKeys } from "../../../../utils/validation";
import type {
  LandlordMaintenanceOption,
  ServicePackage,
} from "../../../../types/dtos/MarketplaceDtos";

export interface CartEntry {
  pkg: ServicePackage;
  quantity: number;
}

interface MarketplaceCartDrawerProps {
  cart: CartEntry[];
  maintenanceOptions: LandlordMaintenanceOption[];
  selectedMaintenanceReqId: string;
  submitting: boolean;
  onChangeMaintenanceReqId: (id: string) => void;
  onUpdateQuantity: (packageId: number, rawQty: number) => void;
  onRemoveFromCart: (packageId: number) => void;
  onClearCart: () => void;
  onSubmitOrder: (e: React.FormEvent) => void;
}

export const MarketplaceCartDrawer: React.FC<MarketplaceCartDrawerProps> = ({
  cart,
  maintenanceOptions,
  selectedMaintenanceReqId,
  submitting,
  onChangeMaintenanceReqId,
  onUpdateQuantity,
  onRemoveFromCart,
  onClearCart,
  onSubmitOrder,
}) => {
  const totalCartUnits = cart.reduce((sum, item) => sum + item.quantity, 0);
  const cartTotal = cart.reduce((sum, item) => sum + item.pkg.price * item.quantity, 0);

  return (
    <aside className="card cart-drawer" aria-label="Service order cart">
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "0.75rem",
        }}
      >
        <h3 style={{ margin: 0 }}>Order Cart ({totalCartUnits})</h3>
        {cart.length > 0 && (
          <button type="button" className="btn btn-outline btn-sm" onClick={onClearCart}>
            Clear
          </button>
        )}
      </div>

      {cart.length === 0 ? (
        <p className="subtitle" style={{ margin: "0.5rem 0 0" }}>
          Select one or more service packages from the catalog to build an order.
        </p>
      ) : (
        <form onSubmit={onSubmitOrder} className="form">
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
                        ? onUpdateQuantity(pkg.packageId, quantity - 1)
                        : onRemoveFromCart(pkg.packageId)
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
                    onChange={(e) => onUpdateQuantity(pkg.packageId, Number(e.target.value))}
                    style={{ width: "62px", textAlign: "center", padding: "0.35rem" }}
                  />
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    aria-label={`Increase ${pkg.title} quantity`}
                    onClick={() => onUpdateQuantity(pkg.packageId, quantity + 1)}
                  >
                    +
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    aria-label={`Remove ${pkg.title}`}
                    onClick={() => onRemoveFromCart(pkg.packageId)}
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

          <label htmlFor="cart-maint-select">
            Link Maintenance Request (Optional)
            <select
              id="cart-maint-select"
              value={selectedMaintenanceReqId}
              onChange={(e) => onChangeMaintenanceReqId(e.target.value)}
            >
              <option value="">Standalone Service Order (No Maintenance Link)</option>
              {maintenanceOptions.map((m) => (
                <option key={m.reqId} value={m.reqId}>
                  {m.propertyAddress} ({m.district}) — {m.description.slice(0, 45)} [{m.status}]
                </option>
              ))}
            </select>
            <span className="field-hint">
              When the order is marked Completed, the total is automatically logged into your
              Property Expenses.
            </span>
          </label>

          <div className="cart-summary-box">
            <span>Order Total</span>
            <strong>{cartTotal.toLocaleString()} EGP</strong>
          </div>

          <button type="submit" className="btn btn-primary full-width" disabled={submitting}>
            {submitting && <InlineSpinner />}
            {submitting ? "Placing Order..." : "Place Service Order"}
          </button>
        </form>
      )}
    </aside>
  );
};
