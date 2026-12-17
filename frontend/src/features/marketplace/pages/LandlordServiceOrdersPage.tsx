import React, { useEffect, useMemo, useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { extractErrorMessage } from "../../../api/axiosClient";
import { ConfirmDialog } from "../../../components/ConfirmDialog";
import { StatusBadge } from "../../../components/StatusBadge";
import { marketplaceApi } from "../api";
import type { ServiceOrder, ServiceOrderStatus } from "../types";

const ORDER_STATUSES: ServiceOrderStatus[] = [
  "Pending",
  "Confirmed",
  "In Progress",
  "Completed",
  "Cancelled",
];

export const LandlordServiceOrdersPage: React.FC = () => {
  const [orders, setOrders] = useState<ServiceOrder[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);

  const [pendingAction, setPendingAction] = useState<{
    order: ServiceOrder;
    nextStatus: ServiceOrderStatus;
  } | null>(null);

  const fetchOrders = async (status?: string) => {
    setLoading(true);
    setError("");
    try {
      const data = await marketplaceApi.getMyOrders(status || undefined);
      setOrders(data);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load service orders."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders(statusFilter);
  }, [statusFilter]);

  const stats = useMemo(() => {
    const active = orders.filter(
      (o) => o.status === "Pending" || o.status === "Confirmed" || o.status === "In Progress"
    ).length;
    const completedSpend = orders
      .filter((o) => o.status === "Completed")
      .reduce((sum, o) => sum + o.totalAmount, 0);
    return {
      total: orders.length,
      active,
      completedSpend,
    };
  }, [orders]);

  const executeStatusChange = async (order: ServiceOrder, nextStatus: ServiceOrderStatus) => {
    setError("");
    setSuccess("");
    setBusyId(order.orderId);
    try {
      const updated = await marketplaceApi.updateOrderStatus(order.orderId, nextStatus);
      setOrders((prev) =>
        prev.map((o) => (o.orderId === order.orderId ? updated : o))
      );
      setSuccess(
        nextStatus === "Completed"
          ? `Order marked Completed and ${updated.totalAmount.toLocaleString()} EGP was automatically logged to Property Expenses.`
          : `Order status updated to ${updated.status}.`
      );
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to update service order status."));
    } finally {
      setBusyId(null);
      setPendingAction(null);
    }
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h2>My Service Orders</h2>
          <p className="subtitle">
            Track order progress, inspect itemized totals, and auto-log completed service costs to Expenses
          </p>
        </div>
        <div className="action-row">
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => fetchOrders(statusFilter)}
          >
            Refresh
          </button>
          <Link to="/landlord/marketplace" className="btn btn-primary">
            + Order Services
          </Link>
        </div>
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
      {success && <div className="alert alert-success">{success}</div>}

      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Total Orders</div>
          <div className="kpi-value">{stats.total}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Active Orders</div>
          <div className="kpi-value">{stats.active}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Completed Order Spend</div>
          <div className="kpi-value" style={{ color: "var(--badge-blue-text)" }}>
            {stats.completedSpend.toLocaleString()} EGP
          </div>
        </div>
      </div>

      <div className="card">
        <div className="toolbar">
          <label>
            Filter by Status
            <select
              aria-label="Filter service orders by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">All Statuses</option>
              {ORDER_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
        </div>

        {loading ? (
          <p>Loading your service orders...</p>
        ) : orders.length === 0 ? (
          <p className="subtitle" style={{ margin: 0 }}>
            No service orders found. Visit the Service Marketplace to place an order.
          </p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Order Date</th>
                  <th>Packages Ordered</th>
                  <th>Linked Property / Issue</th>
                  <th>Total</th>
                  <th>Status</th>
                  <th>Expense Sync</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.orderId}>
                    <td>
                      <strong>{o.orderDate}</strong>
                      <div className="field-hint">
                        {o.totalItemsCount} {o.totalItemsCount === 1 ? "item" : "items"}
                      </div>
                    </td>
                    <td>
                      <div style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
                        {o.items.map((item) => (
                          <div key={item.packageId}>
                            <strong>{item.packageTitle}</strong> × {item.quantity}{" "}
                            <span className="field-hint">
                              ({item.unitPrice.toLocaleString()} EGP · {item.serviceCategory})
                            </span>
                          </div>
                        ))}
                      </div>
                    </td>
                    <td>
                      {o.propertyAddress ? (
                        <div>
                          <strong>{o.propertyAddress}</strong>
                          <div className="field-hint">
                            {o.district} — {o.maintenanceSummary}
                          </div>
                        </div>
                      ) : (
                        <span className="field-hint">Standalone Order</span>
                      )}
                    </td>
                    <td>
                      <strong>{o.totalAmount.toLocaleString()} EGP</strong>
                    </td>
                    <td>
                      <StatusBadge status={o.status} />
                    </td>
                    <td>
                      {o.expenseId ? (
                        <Link to="/landlord/expenses" className="status-badge status-paid">
                          Logged to Expenses
                        </Link>
                      ) : (
                        <span className="field-hint">
                          {o.status === "Cancelled" ? "N/A" : "Logs on completion"}
                        </span>
                      )}
                    </td>
                    <td>
                      <div className="action-row">
                        {o.status === "Pending" && (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            disabled={busyId === o.orderId}
                            onClick={() => executeStatusChange(o, "Confirmed")}
                          >
                            Confirm
                          </button>
                        )}
                        {o.status === "Confirmed" && (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            disabled={busyId === o.orderId}
                            onClick={() => executeStatusChange(o, "In Progress")}
                          >
                            Start Work
                          </button>
                        )}
                        {o.status === "In Progress" && (
                          <button
                            type="button"
                            className="btn btn-success btn-sm"
                            disabled={busyId === o.orderId}
                            onClick={() => setPendingAction({ order: o, nextStatus: "Completed" })}
                          >
                            Mark Completed
                          </button>
                        )}
                        {(o.status === "Pending" ||
                          o.status === "Confirmed" ||
                          o.status === "In Progress") && (
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            disabled={busyId === o.orderId}
                            onClick={() => setPendingAction({ order: o, nextStatus: "Cancelled" })}
                          >
                            Cancel
                          </button>
                        )}
                        {(o.status === "Completed" || o.status === "Cancelled") && (
                          <span className="field-hint">Finalized</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(pendingAction)}
        title={
          pendingAction?.nextStatus === "Completed"
            ? "Complete Service Order?"
            : "Cancel Service Order?"
        }
        message={
          pendingAction?.nextStatus === "Completed"
            ? `Marking this order Completed will automatically record a ${pendingAction.order.totalAmount.toLocaleString()} EGP "Service Order" expense in your Property Expenses ledger.`
            : "Are you sure you want to cancel this service order? Cancelled orders cannot be reopened."
        }
        confirmLabel={
          pendingAction?.nextStatus === "Completed" ? "Complete & Log Expense" : "Cancel Order"
        }
        confirmVariant={pendingAction?.nextStatus === "Completed" ? "success" : "danger"}
        busy={pendingAction != null && busyId === pendingAction.order.orderId}
        onCancel={() => setPendingAction(null)}
        onConfirm={() => {
          if (pendingAction) {
            executeStatusChange(pendingAction.order, pendingAction.nextStatus);
          }
        }}
      />
    </div>
  );
};
