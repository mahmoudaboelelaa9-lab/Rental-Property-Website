import React, { useMemo, useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { EmptyState } from "../../../components/common/EmptyState";
import { ErrorState } from "../../../components/common/ErrorState";
import { PageSeo } from "../../../components/common/PageSeo";
import { Pagination } from "../../../components/common/Pagination";
import { ConfirmModal } from "../../../components/modal/ConfirmModal";
import { StatCardSkeleton, TableSkeleton } from "../../../components/skeleton";
import { StatusBadge } from "../../../components/StatusBadge";
import { DEFAULT_PAGE_SIZE } from "../../../constants/pagination";
import { ROUTES } from "../../../constants/routes";
import { useAuthQuery } from "../../../hooks/useAuthQuery";
import { useToast } from "../../../hooks/useToast";
import { queryClient } from "../../../hooks/queryClient";
import { queryKeys } from "../../../hooks/queryKeys";
import { getErrorMessage } from "../../../utils/ErrorHandling";
import { marketplaceApi } from "../../../services/apis/shared/MarketplaceAPIs";
import type { ServiceOrder, ServiceOrderStatus } from "../../../types/dtos/MarketplaceDtos";
import styles from "./LandlordServiceOrdersPage.module.css";

const ORDER_STATUSES: ServiceOrderStatus[] = [
  "Pending",
  "Confirmed",
  "In Progress",
  "Completed",
  "Cancelled",
];

export const LandlordServiceOrdersPage: React.FC = () => {
  const toast = useToast();
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [busyId, setBusyId] = useState<number | null>(null);

  const [pendingAction, setPendingAction] = useState<{
    order: ServiceOrder;
    nextStatus: ServiceOrderStatus;
  } | null>(null);

  const params = useMemo(
    () => ({
      status: statusFilter || undefined,
      pageNumber: page,
      pageSize,
    }),
    [statusFilter, page, pageSize]
  );

  const { data, isPending, isFetching, isError, error, refetch } = useAuthQuery(
    (signal) => marketplaceApi.getMyOrdersPaged(params, signal),
    queryKeys.marketplace.landlordOrders(params)
  );

  const orders = useMemo(() => data?.items ?? [], [data]);

  const stats = useMemo(() => {
    const active = orders.filter(
      (o) => o.status === "Pending" || o.status === "Confirmed" || o.status === "In Progress"
    ).length;
    const completedSpend = orders
      .filter((o) => o.status === "Completed")
      .reduce((sum, o) => sum + o.totalAmount, 0);
    return {
      total: data?.totalCount ?? orders.length,
      active,
      completedSpend,
    };
  }, [data, orders]);

  const executeStatusChange = async (order: ServiceOrder, nextStatus: ServiceOrderStatus) => {
    setBusyId(order.orderId);
    try {
      const updated = await marketplaceApi.updateOrderStatus(order.orderId, nextStatus);
      toast.success(
        nextStatus === "Completed"
          ? `Order marked Completed and ${updated.totalAmount.toLocaleString()} EGP was automatically logged to Property Expenses.`
          : `Order status updated to ${updated.status}.`
      );
      await queryClient.invalidateQueries({ queryKey: queryKeys.marketplace.all });
      await queryClient.invalidateQueries({ queryKey: queryKeys.expenses.all });
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to update service order status."));
    } finally {
      setBusyId(null);
      setPendingAction(null);
    }
  };

  return (
    <div className={styles.pageContainer}>
      <PageSeo title="My Service Orders" />
      <div className="page-header">
        <div>
          <h2>My Service Orders</h2>
          <p className="subtitle">
            Track order progress, inspect itemized totals, and auto-log completed service costs to
            Expenses
            {isFetching && !isPending ? " · Refreshing..." : ""}
          </p>
        </div>
        <div className="action-row">
          <button type="button" className="btn btn-outline" onClick={refetch}>
            Refresh
          </button>
          <Link to={ROUTES.LANDLORD.MARKETPLACE} className="btn btn-primary">
            + Order Services
          </Link>
        </div>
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

      {isPending && !data ? (
        <div className="kpi-grid">
          <StatCardSkeleton count={3} />
        </div>
      ) : (
        <div className="kpi-grid">
          <div className="kpi-card">
            <div className="kpi-label">Total Orders</div>
            <div className="kpi-value">{stats.total}</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Active Orders (Page)</div>
            <div className="kpi-value">{stats.active}</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Completed Order Spend (Page)</div>
            <div className="kpi-value" style={{ color: "var(--badge-blue-text)" }}>
              {stats.completedSpend.toLocaleString()} EGP
            </div>
          </div>
        </div>
      )}

      <div className="card">
        <div className="toolbar">
          <label htmlFor="orders-status-filter">
            Filter by Status
            <select
              id="orders-status-filter"
              aria-label="Filter service orders by status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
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

        {isPending && !data ? (
          <TableSkeleton rows={5} columns={7} label="Loading your service orders..." />
        ) : isError && !data ? (
          <ErrorState
            error={error}
            fallbackMessage="Failed to load service orders."
            onRetry={refetch}
          />
        ) : orders.length === 0 ? (
          <EmptyState
            title="No service orders"
            description="No service orders found. Visit the Service Marketplace to place an order."
            actionLabel="Browse Service Marketplace"
            actionTo={ROUTES.LANDLORD.MARKETPLACE}
          />
        ) : (
          <>
            <div className="table-wrap">
              <table data-testid="landlord-orders-table">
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
                          <Link to={ROUTES.LANDLORD.EXPENSES} className="status-badge status-paid">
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
                              onClick={() =>
                                setPendingAction({ order: o, nextStatus: "Completed" })
                              }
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
                              onClick={() =>
                                setPendingAction({ order: o, nextStatus: "Cancelled" })
                              }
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
        variant={pendingAction?.nextStatus === "Completed" ? "success" : "danger"}
        busy={pendingAction != null && busyId === pendingAction.order.orderId}
        onCancel={() => setPendingAction(null)}
        onConfirm={() => {
          if (pendingAction) {
            void executeStatusChange(pendingAction.order, pendingAction.nextStatus);
          }
        }}
      />
    </div>
  );
};
