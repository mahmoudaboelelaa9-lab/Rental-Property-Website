import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { extractErrorMessage } from "../../../api/axiosClient";
import { StatusBadge } from "../../../components/StatusBadge";
import { billingApi } from "../api";
import { InvoiceDetailsAndPayModal } from "../components/InvoiceDetailsAndPayModal";
import {
  INVOICE_STATUS_OPTIONS,
  INVOICE_TYPE_OPTIONS,
  type TenantInvoiceItem,
} from "../types";

export const MyInvoicesPage: React.FC = () => {
  const [invoices, setInvoices] = useState<TenantInvoiceItem[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<number | null>(null);

  const fetchInvoices = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await billingApi.getMyInvoices(
        statusFilter || undefined,
        typeFilter || undefined
      );
      setInvoices(data);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load your invoices."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInvoices();
  }, [statusFilter, typeFilter]);

  const summary = useMemo(() => {
    let unpaid = 0;
    let overdue = 0;
    let paid = 0;
    for (const inv of invoices) {
      if (inv.status === "Overdue") {
        overdue += Math.max(0, inv.balanceDue);
        unpaid += Math.max(0, inv.balanceDue);
      } else if (inv.status === "Unpaid" || inv.status === "Partially Paid") {
        unpaid += Math.max(0, inv.balanceDue);
      }
      paid += Math.max(0, inv.paidAmount);
    }
    return { unpaid, overdue, paid };
  }, [invoices]);

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h2>Pay Rent & Invoices</h2>
          <p className="subtitle">
            Review your rent bills, admin adjustments, and submit online payments
          </p>
        </div>
        <button type="button" className="btn btn-outline" onClick={fetchInvoices}>
          Refresh
        </button>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Total Unpaid Balance</div>
          <div className="kpi-value">{summary.unpaid.toLocaleString()} EGP</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Overdue Balance</div>
          <div className="kpi-value" style={{ color: summary.overdue > 0 ? "var(--badge-red-text)" : undefined }}>
            {summary.overdue.toLocaleString()} EGP
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Total Paid</div>
          <div className="kpi-value" style={{ color: "var(--badge-green-text)" }}>
            {summary.paid.toLocaleString()} EGP
          </div>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="card">
        <div className="toolbar">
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

          {(statusFilter || typeFilter) && (
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => {
                setStatusFilter("");
                setTypeFilter("");
              }}
            >
              Clear Filters
            </button>
          )}
        </div>

        {loading ? (
          <p>Loading your invoices...</p>
        ) : invoices.length === 0 ? (
          <p className="subtitle" style={{ margin: 0 }}>
            No invoices match your current filters.
          </p>
        ) : (
          <div className="table-wrap">
            <table>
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
                        <Link to={`/properties/${inv.propertyId}`}>{inv.propertyAddress}</Link>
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
                          className={payable ? "btn btn-primary btn-sm" : "btn btn-outline btn-sm"}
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
        )}
      </div>

      <InvoiceDetailsAndPayModal
        invoiceId={selectedInvoiceId}
        onClose={() => setSelectedInvoiceId(null)}
        onPaymentCompleted={fetchInvoices}
      />
    </div>
  );
};
