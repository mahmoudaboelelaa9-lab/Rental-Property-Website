import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { EmptyState } from "../../../components/common/EmptyState";
import { ErrorState } from "../../../components/common/ErrorState";
import { PageSeo } from "../../../components/common/PageSeo";
import { Pagination } from "../../../components/common/Pagination";
import { StatCardSkeleton, TableSkeleton } from "../../../components/skeleton";
import { StatusBadge } from "../../../components/StatusBadge";
import { DEFAULT_PAGE_SIZE } from "../../../constants/pagination";
import { ROUTES } from "../../../constants/routes";
import { useAuthQuery } from "../../../hooks/useAuthQuery";
import { queryClient } from "../../../hooks/queryClient";
import { queryKeys } from "../../../hooks/queryKeys";
import { billingApi } from "../../../services/apis/shared/BillingAPIs";
import { InvoiceDetailsAndPayModal } from "./components/InvoiceDetailsAndPayModal";
import { INVOICE_STATUS_OPTIONS, INVOICE_TYPE_OPTIONS } from "../../../types/dtos/BillingDtos";
import styles from "./MyInvoicesPage.module.css";

export const MyInvoicesPage: React.FC = () => {
  const [statusFilter, setStatusFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<number | null>(null);

  const params = useMemo(
    () => ({
      status: statusFilter || undefined,
      type: typeFilter || undefined,
      pageNumber: page,
      pageSize,
    }),
    [statusFilter, typeFilter, page, pageSize]
  );

  const { data, isPending, isFetching, isError, error, refetch } = useAuthQuery(
    (signal) => billingApi.getMyInvoicesPaged(params, signal),
    queryKeys.billing.myInvoices(params)
  );

  const summary = useMemo(() => {
    const items = data?.items ?? [];
    let unpaid = 0;
    let overdue = 0;
    let paid = 0;
    for (const inv of items) {
      if (inv.status === "Overdue") {
        overdue += Math.max(0, inv.balanceDue);
        unpaid += Math.max(0, inv.balanceDue);
      } else if (inv.status === "Unpaid" || inv.status === "Partially Paid") {
        unpaid += Math.max(0, inv.balanceDue);
      }
      paid += Math.max(0, inv.paidAmount);
    }
    return { unpaid, overdue, paid };
  }, [data]);

  const invoices = data?.items ?? [];

  return (
    <div className={styles.pageContainer}>
      <PageSeo title="Pay Rent & Invoices" />
      <div className="page-header">
        <div>
          <h2>Pay Rent & Invoices</h2>
          <p className="subtitle">
            Review your rent bills, admin adjustments, and submit online payments
            {isFetching && !isPending ? " · Refreshing..." : ""}
          </p>
        </div>
        <button type="button" className="btn btn-outline" onClick={refetch}>
          Refresh
        </button>
      </div>

      {isPending && !data ? (
        <div className="kpi-grid">
          <StatCardSkeleton count={3} />
        </div>
      ) : (
        <div className="kpi-grid">
          <div className="kpi-card">
            <div className="kpi-label">Unpaid Balance (Page)</div>
            <div className="kpi-value">{summary.unpaid.toLocaleString()} EGP</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Overdue Balance (Page)</div>
            <div
              className="kpi-value"
              style={{ color: summary.overdue > 0 ? "var(--badge-red-text)" : undefined }}
            >
              {summary.overdue.toLocaleString()} EGP
            </div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Total Paid (Page)</div>
            <div className="kpi-value" style={{ color: "var(--badge-green-text)" }}>
              {summary.paid.toLocaleString()} EGP
            </div>
          </div>
        </div>
      )}

      <div className="card">
        <div className="toolbar">
          <select
            aria-label="Filter by invoice status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Statuses</option>
            {INVOICE_STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by invoice type"
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Types</option>
            {INVOICE_TYPE_OPTIONS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          {(statusFilter || typeFilter) && (
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => {
                setStatusFilter("");
                setTypeFilter("");
                setPage(1);
              }}
            >
              Clear Filters
            </button>
          )}
        </div>

        {isPending && !data ? (
          <TableSkeleton rows={5} columns={9} label="Loading your invoices..." />
        ) : isError && !data ? (
          <ErrorState
            error={error}
            fallbackMessage="Failed to load your invoices."
            onRetry={refetch}
          />
        ) : invoices.length === 0 ? (
          <EmptyState
            title="No invoices found"
            description="No invoices match your current filters."
          />
        ) : (
          <>
            <div className="table-wrap">
              <table data-testid="tenant-invoices-table">
                <thead>
                  <tr>
                    <th>Property</th>
                    <th>Landlord</th>
                    <th>Type</th>
                    <th>Issue / Due</th>
                    <th>Original / Adj.</th>
                    <th>Amount To Pay</th>
                    <th>Balance Due</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {invoices.map((inv) => {
                    const payable =
                      inv.balanceDue > 0 &&
                      (inv.status === "Unpaid" ||
                        inv.status === "Partially Paid" ||
                        inv.status === "Overdue");

                    return (
                      <tr key={inv.invoiceId}>
                        <td>
                          <Link to={ROUTES.PROPERTY_DETAIL(inv.propertyId)}>
                            {inv.propertyAddress}
                          </Link>
                          <div className="field-hint">{inv.district}</div>
                        </td>
                        <td>{inv.landlordName}</td>
                        <td>{inv.type}</td>
                        <td>
                          {inv.issueDate}
                          <div className="field-hint">Due: {inv.dueDate}</div>
                        </td>
                        <td>
                          {inv.originalAmount.toLocaleString()} EGP
                          {inv.adjustmentTotal !== 0 && (
                            <div className="field-hint">
                              Adj: {inv.adjustmentTotal > 0 ? "+" : ""}
                              {inv.adjustmentTotal.toLocaleString()} EGP
                            </div>
                          )}
                        </td>
                        <td>
                          <strong>{inv.amountToPay.toLocaleString()} EGP</strong>
                          {inv.paidAmount > 0 && (
                            <div className="field-hint">
                              Paid: {inv.paidAmount.toLocaleString()} EGP
                            </div>
                          )}
                        </td>
                        <td>
                          <strong>{inv.balanceDue.toLocaleString()} EGP</strong>
                        </td>
                        <td>
                          <StatusBadge status={inv.status} />
                        </td>
                        <td>
                          <button
                            type="button"
                            className={
                              payable ? "btn btn-primary btn-sm" : "btn btn-outline btn-sm"
                            }
                            onClick={() => setSelectedInvoiceId(inv.invoiceId)}
                          >
                            {payable ? "View / Pay" : "View Receipt"}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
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

      <InvoiceDetailsAndPayModal
        invoiceId={selectedInvoiceId}
        onClose={() => setSelectedInvoiceId(null)}
        onPaymentCompleted={() => {
          void queryClient.invalidateQueries({ queryKey: queryKeys.billing.all });
        }}
      />
    </div>
  );
};
