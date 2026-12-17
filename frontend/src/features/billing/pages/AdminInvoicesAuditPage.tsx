import React, { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { extractErrorMessage } from "../../../api/axiosClient";
import { ConfirmDialog } from "../../../components/ConfirmDialog";
import { StatusBadge } from "../../../components/StatusBadge";
import { billingApi } from "../api";
import { AdjustInvoiceModal } from "../components/AdjustInvoiceModal";
import {
  INVOICE_STATUS_OPTIONS,
  INVOICE_TYPE_OPTIONS,
  type AdminInvoiceItem,
  type InvoiceDetail,
  type InvoicePaymentItem,
} from "../types";

export const AdminInvoicesAuditPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const leaseIdParam = searchParams.get("leaseId");
  const parsedLeaseId = leaseIdParam && /^\d+$/.test(leaseIdParam) ? Number(leaseIdParam) : undefined;
  const urlSearchParam = searchParams.get("search") ?? "";
  const urlContextParam = searchParams.get("context") ?? "";

  const [items, setItems] = useState<AdminInvoiceItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);

  const [leaseIdFilter, setLeaseIdFilter] = useState<number | undefined>(parsedLeaseId);
  const [leaseContext, setLeaseContext] = useState<string>(urlContextParam);
  const [search, setSearch] = useState<string>(urlSearchParam);
  const [district, setDistrict] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [adjustingInvoice, setAdjustingInvoice] = useState<AdminInvoiceItem | null>(null);
  const [cancellingInvoice, setCancellingInvoice] = useState<AdminInvoiceItem | null>(null);
  const [cancelBusy, setCancelBusy] = useState(false);

  const [detailModalInvoice, setDetailModalInvoice] = useState<InvoiceDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [refundingPayment, setRefundingPayment] = useState<InvoicePaymentItem | null>(null);
  const [refundBusy, setRefundBusy] = useState(false);

  const fetchInvoices = async (
    targetPage = page,
    overrides?: {
      search?: string;
      district?: string;
      status?: string;
      type?: string;
      leaseId?: number | undefined;
    }
  ) => {
    setLoading(true);
    setError("");
    const activeSearch = overrides && "search" in overrides ? overrides.search : search;
    const activeDistrict = overrides && "district" in overrides ? overrides.district : district;
    const activeStatus = overrides && "status" in overrides ? overrides.status : statusFilter;
    const activeType = overrides && "type" in overrides ? overrides.type : typeFilter;
    const activeLeaseId = overrides && "leaseId" in overrides ? overrides.leaseId : leaseIdFilter;

    try {
      const res = await billingApi.getAdminInvoices({
        status: activeStatus || undefined,
        type: activeType || undefined,
        district: activeDistrict?.trim() || undefined,
        leaseId: activeLeaseId,
        search: activeSearch?.trim() || undefined,
        page: targetPage,
        pageSize: 20,
      });
      setItems(res.items);
      setTotalCount(res.totalCount);
      setTotalPages(Math.max(1, res.totalPages));
      setPage(res.page);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load platform invoices."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setLeaseIdFilter(parsedLeaseId);
    setLeaseContext(urlContextParam);
    setSearch(urlSearchParam);
    fetchInvoices(1, {
      leaseId: parsedLeaseId,
      search: urlSearchParam,
    });
  }, [parsedLeaseId, urlSearchParam, urlContextParam, statusFilter, typeFilter]);

  const openDetails = async (invoiceId: number) => {
    setLoadingDetail(true);
    setError("");
    try {
      const detail = await billingApi.getInvoiceById(invoiceId);
      setDetailModalInvoice(detail);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load invoice payment history."));
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleConfirmCancelInvoice = async () => {
    if (!cancellingInvoice) return;
    setCancelBusy(true);
    setError("");
    setSuccess("");
    try {
      await billingApi.updateAdminInvoiceStatus(cancellingInvoice.invoiceId, "Cancelled");
      setSuccess(
        `Invoice for ${cancellingInvoice.tenantName} (${cancellingInvoice.propertyAddress}) cancelled.`
      );
      setCancellingInvoice(null);
      await fetchInvoices(page);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to cancel invoice."));
      setCancellingInvoice(null);
    } finally {
      setCancelBusy(false);
    }
  };

  const handleConfirmRefund = async () => {
    if (!refundingPayment) return;
    setRefundBusy(true);
    setError("");
    setSuccess("");
    try {
      const updated = await billingApi.markPaymentRefunded(refundingPayment.paymentId);
      setDetailModalInvoice(updated);
      setSuccess(
        `Payment ${refundingPayment.transactionRef || ""} marked as Refunded. Invoice status is now ${updated.status}.`
      );
      setRefundingPayment(null);
      await fetchInvoices(page);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to mark payment as refunded."));
      setRefundingPayment(null);
    } finally {
      setRefundBusy(false);
    }
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h2>Invoices & Payments Audit</h2>
          <p className="subtitle">
            Audit tenant invoices, apply signed adjustments (+/-), cancel unpaid bills, and mark
            completed payments as refunded
          </p>
        </div>
        <button type="button" className="btn btn-outline" onClick={() => fetchInvoices(page)}>
          Refresh
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      {leaseIdFilter && (
        <div className="pending-banner" role="status">
          <div>
            <strong>Complaint Lease Filter Active:</strong>{" "}
            {leaseContext || "Showing invoices for the selected complaint's lease contract."}
          </div>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => {
              setLeaseIdFilter(undefined);
              setLeaseContext("");
              setSearch("");
              setSearchParams({});
              fetchInvoices(1, { leaseId: undefined, search: "" });
            }}
          >
            Show All Invoices
          </button>
        </div>
      )}

      <div className="card">
        <form
          className="toolbar"
          onSubmit={(e) => {
            e.preventDefault();
            fetchInvoices(1);
          }}
        >
          <input
            placeholder="Search by Name, Username, Email, Property, or Tx Ref..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <input
            placeholder="District..."
            value={district}
            onChange={(e) => setDistrict(e.target.value)}
          />
          <select
            aria-label="Filter by invoice status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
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
            onChange={(e) => setTypeFilter(e.target.value)}
          >
            <option value="">All Types</option>
            {INVOICE_TYPE_OPTIONS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <button type="submit" className="btn btn-primary">
            Search
          </button>
          {(search || district || statusFilter || typeFilter || leaseIdFilter) && (
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => {
                setSearch("");
                setDistrict("");
                setStatusFilter("");
                setTypeFilter("");
                setLeaseIdFilter(undefined);
                setLeaseContext("");
                setSearchParams({});
                fetchInvoices(1, {
                  search: "",
                  district: "",
                  status: "",
                  type: "",
                  leaseId: undefined,
                });
              }}
            >
              Reset
            </button>
          )}
        </form>

        <p className="field-hint" style={{ marginBottom: "0.75rem" }}>
          Showing {items.length} of {totalCount} tenant invoices (Page {page} of {totalPages})
        </p>

        {loading ? (
          <p>Loading platform invoices...</p>
        ) : items.length === 0 ? (
          <p className="subtitle" style={{ margin: 0 }}>
            No tenant invoices match your filters.
          </p>
        ) : (
          <>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Tenant</th>
                    <th>Property</th>
                    <th>Type</th>
                    <th>Issue / Due</th>
                    <th>Original / Adjusted</th>
                    <th>Paid / Balance</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((inv) => {
                    const canAdjust = inv.status !== "Cancelled";
                    const canCancel = inv.status !== "Cancelled" && inv.paidAmount === 0;

                    return (
                      <tr key={inv.invoiceId}>
                        <td>
                          <Link to={`/users/${inv.tenantId}`}>{inv.tenantName}</Link>
                          {inv.tenantUserName && (
                            <div className="field-hint">@{inv.tenantUserName}</div>
                          )}
                        </td>
                        <td>
                          <Link to={`/properties/${inv.propertyId}`}>{inv.propertyAddress}</Link>
                          <div className="field-hint">
                            {inv.district} · Landlord: {inv.landlordName}
                          </div>
                        </td>
                        <td>{inv.type}</td>
                        <td>
                          {inv.issueDate}
                          <div className="field-hint">Due: {inv.dueDate}</div>
                        </td>
                        <td>
                          <strong>{inv.amountToPay.toLocaleString()} EGP</strong>
                          <div className="field-hint">
                            Orig: {inv.originalAmount.toLocaleString()}
                            {inv.adjustmentTotal !== 0
                              ? ` (${inv.adjustmentTotal > 0 ? "+" : ""}${inv.adjustmentTotal.toLocaleString()})`
                              : ""}
                          </div>
                        </td>
                        <td>
                          Paid: {inv.paidAmount.toLocaleString()} EGP
                          <div className="field-hint">
                            Balance: <strong>{inv.balanceDue.toLocaleString()} EGP</strong>
                          </div>
                        </td>
                        <td>
                          <StatusBadge status={inv.status} />
                        </td>
                        <td>
                          <div className="action-row">
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              disabled={loadingDetail}
                              onClick={() => openDetails(inv.invoiceId)}
                            >
                              Payments
                            </button>
                            {canAdjust && (
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                onClick={() => setAdjustingInvoice(inv)}
                              >
                                Adjust (+/-)
                              </button>
                            )}
                            {canCancel && (
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                onClick={() => setCancellingInvoice(inv)}
                              >
                                Cancel
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="action-row" style={{ marginTop: "1rem", justifyContent: "flex-end" }}>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={page <= 1}
                  onClick={() => fetchInvoices(page - 1)}
                >
                  ← Previous
                </button>
                <span className="field-hint">
                  Page {page} / {totalPages}
                </span>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={page >= totalPages}
                  onClick={() => fetchInvoices(page + 1)}
                >
                  Next →
                </button>
              </div>
            )}
          </>
        )}
      </div>

      <AdjustInvoiceModal
        invoice={adjustingInvoice}
        onClose={() => setAdjustingInvoice(null)}
        onAdjusted={() => {
          setSuccess("Invoice adjusted and audit penalty recorded.");
          fetchInvoices(page);
        }}
      />

      <ConfirmDialog
        open={cancellingInvoice != null}
        title="Cancel Unpaid Invoice"
        message={
          cancellingInvoice
            ? `Cancel the ${cancellingInvoice.type} invoice for ${cancellingInvoice.tenantName} at "${cancellingInvoice.propertyAddress}"?`
            : ""
        }
        confirmLabel="Cancel Invoice"
        confirmVariant="danger"
        busy={cancelBusy}
        onConfirm={handleConfirmCancelInvoice}
        onCancel={() => setCancellingInvoice(null)}
      />

      {detailModalInvoice && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-invoice-detail-title"
          onClick={() => !refundBusy && setDetailModalInvoice(null)}
        >
          <div className="modal-card modal-card-lg" onClick={(e) => e.stopPropagation()}>
            <div className="property-card-top" style={{ marginBottom: "0.75rem" }}>
              <h3 id="admin-invoice-detail-title" style={{ margin: 0 }}>
                Invoice Audit & Payments
              </h3>
              <StatusBadge status={detailModalInvoice.status} />
            </div>

            <p className="subtitle" style={{ marginBottom: "1rem" }}>
              Tenant: <strong>{detailModalInvoice.tenantName}</strong> · Property:{" "}
              <strong>{detailModalInvoice.propertyAddress}</strong> ({detailModalInvoice.district})
            </p>

            <div className="spec-boxes" style={{ marginBottom: "1rem" }}>
              <div className="spec-box">
                <strong>{detailModalInvoice.originalAmount.toLocaleString()} EGP</strong>
                <span>Original</span>
              </div>
              <div className="spec-box">
                <strong>
                  {detailModalInvoice.adjustmentTotal >= 0 ? "+" : ""}
                  {detailModalInvoice.adjustmentTotal.toLocaleString()} EGP
                </strong>
                <span>Net Adj.</span>
              </div>
              <div className="spec-box">
                <strong>{detailModalInvoice.paidAmount.toLocaleString()} EGP</strong>
                <span>Paid</span>
              </div>
              <div className="spec-box">
                <strong>{detailModalInvoice.balanceDue.toLocaleString()} EGP</strong>
                <span>Balance</span>
              </div>
            </div>

            <h4>Payment History ({detailModalInvoice.payments.length})</h4>
            {detailModalInvoice.payments.length === 0 ? (
              <p className="subtitle" style={{ marginTop: "0.4rem" }}>
                No payments recorded for this invoice.
              </p>
            ) : (
              <div className="table-wrap" style={{ marginTop: "0.5rem" }}>
                <table>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Method</th>
                      <th>Reference</th>
                      <th>Amount</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detailModalInvoice.payments.map((p) => (
                      <tr key={p.paymentId}>
                        <td>{p.paymentDate}</td>
                        <td>{p.method}</td>
                        <td>{p.transactionRef || "—"}</td>
                        <td>{p.amountPaid.toLocaleString()} EGP</td>
                        <td>
                          <StatusBadge status={p.status} />
                        </td>
                        <td>
                          {p.status === "Completed" ? (
                            <button
                              type="button"
                              className="btn btn-warning btn-sm"
                              onClick={() => setRefundingPayment(p)}
                            >
                              Mark Refunded
                            </button>
                          ) : (
                            "—"
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {detailModalInvoice.penalties.length > 0 && (
              <>
                <hr className="divider" />
                <h4>Adjustment & Penalty Audit ({detailModalInvoice.penalties.length})</h4>
                <div className="table-wrap" style={{ marginTop: "0.5rem" }}>
                  <table>
                    <thead>
                      <tr>
                        <th>Type</th>
                        <th>Amount</th>
                        <th>Source</th>
                        <th>Admin</th>
                        <th>Reason</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detailModalInvoice.penalties.map((pen) => (
                        <tr key={pen.penaltyId}>
                          <td>{pen.type}</td>
                          <td>
                            {pen.type === "Deduction" ? "-" : "+"}
                            {pen.amount.toLocaleString()} EGP
                          </td>
                          <td>{pen.source}</td>
                          <td>{pen.adminName}</td>
                          <td>{pen.reason || "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            <div className="modal-actions" style={{ marginTop: "1rem" }}>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => setDetailModalInvoice(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={refundingPayment != null}
        title="Mark Payment as Refunded"
        message={
          refundingPayment
            ? `Mark payment ${refundingPayment.transactionRef || ""} (${refundingPayment.amountPaid.toLocaleString()} EGP) as Refunded? The parent invoice status will automatically recalculate.`
            : ""
        }
        confirmLabel="Mark Refunded"
        confirmVariant="warning"
        busy={refundBusy}
        onConfirm={handleConfirmRefund}
        onCancel={() => setRefundingPayment(null)}
      />
    </div>
  );
};
