import React, { useEffect, useState } from "react";
import { extractErrorMessage } from "../../../api/axiosClient";
import { StatusBadge } from "../../../components/StatusBadge";
import {
  blockInvalidNumericKeys,
  MAX_NUMERIC_VALUE,
  validateNumberRange,
} from "../../../utils/validation";
import { billingApi } from "../api";
import {
  PAYMENT_METHOD_OPTIONS,
  type InvoiceDetail,
  type InvoicePaymentItem,
  type PaymentMethod,
} from "../types";

interface Props {
  invoiceId: number | null;
  onClose: () => void;
  onPaymentCompleted: () => void;
}

export const InvoiceDetailsAndPayModal: React.FC<Props> = ({
  invoiceId,
  onClose,
  onPaymentCompleted,
}) => {
  const [detail, setDetail] = useState<InvoiceDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [method, setMethod] = useState<PaymentMethod>("Credit Card");
  const [amountPaid, setAmountPaid] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [payError, setPayError] = useState("");
  const [receipt, setReceipt] = useState<{
    message: string;
    payment: InvoicePaymentItem;
  } | null>(null);

  useEffect(() => {
    if (invoiceId == null) {
      setDetail(null);
      setReceipt(null);
      setError("");
      setPayError("");
      return;
    }

    setLoading(true);
    setError("");
    setPayError("");
    setReceipt(null);

    billingApi
      .getInvoiceById(invoiceId)
      .then((data) => {
        setDetail(data);
        setAmountPaid(data.balanceDue > 0 ? String(data.balanceDue) : "");
      })
      .catch((err) => setError(extractErrorMessage(err, "Failed to load invoice details.")))
      .finally(() => setLoading(false));
  }, [invoiceId]);

  if (invoiceId == null) return null;

  const canPay =
    detail != null &&
    detail.balanceDue > 0 &&
    (detail.status === "Unpaid" ||
      detail.status === "Partially Paid" ||
      detail.status === "Overdue");

  const maxPayable = detail ? Math.min(detail.balanceDue, MAX_NUMERIC_VALUE) : MAX_NUMERIC_VALUE;

  const handlePaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail) return;

    setPayError("");
    const amtErr = validateNumberRange(amountPaid, "Payment amount", 0.01, maxPayable, {
      required: true,
    });
    if (amtErr) {
      setPayError(amtErr);
      return;
    }

    setSubmitting(true);
    try {
      const res = await billingApi.payInvoice(detail.invoiceId, {
        amountPaid: Number(amountPaid),
        method,
      });
      setDetail(res.invoice);
      setReceipt({ message: res.message, payment: res.payment });
      setAmountPaid(res.invoice.balanceDue > 0 ? String(res.invoice.balanceDue) : "");
      onPaymentCompleted();
    } catch (err) {
      setPayError(extractErrorMessage(err, "Payment could not be completed."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tenant-invoice-modal-title"
      onClick={() => !submitting && onClose()}
    >
      <div className="modal-card modal-card-lg" onClick={(e) => e.stopPropagation()}>
        <div className="property-card-top" style={{ marginBottom: "0.75rem" }}>
          <h3 id="tenant-invoice-modal-title" style={{ margin: 0 }}>
            Invoice Details & Payment
          </h3>
          {detail && <StatusBadge status={detail.status} />}
        </div>

        {loading ? (
          <p>Loading invoice details...</p>
        ) : error ? (
          <div className="alert alert-error">{error}</div>
        ) : detail ? (
          <>
            <p className="subtitle" style={{ marginBottom: "1rem" }}>
              <strong>{detail.propertyAddress}</strong> ({detail.district}) · Landlord:{" "}
              <strong>{detail.landlordName}</strong>
            </p>

            {receipt && (
              <div className="alert alert-success">
                <strong>Payment Receipt Confirmed</strong> — {receipt.message}
                <div style={{ marginTop: "0.35rem", fontSize: "0.9rem" }}>
                  Ref: <strong>{receipt.payment.transactionRef}</strong> · Amount:{" "}
                  <strong>{receipt.payment.amountPaid.toLocaleString()} EGP</strong> · Method:{" "}
                  {receipt.payment.method} · Date: {receipt.payment.paymentDate}
                </div>
              </div>
            )}

            <div className="spec-boxes" style={{ marginBottom: "1rem" }}>
              <div className="spec-box">
                <strong>{detail.originalAmount.toLocaleString()} EGP</strong>
                <span>Original</span>
              </div>
              <div className="spec-box">
                <strong>
                  {detail.adjustmentTotal >= 0 ? "+" : ""}
                  {detail.adjustmentTotal.toLocaleString()} EGP
                </strong>
                <span>Net Adjustments</span>
              </div>
              <div className="spec-box">
                <strong>{detail.paidAmount.toLocaleString()} EGP</strong>
                <span>Paid</span>
              </div>
              <div className="spec-box">
                <strong>{detail.balanceDue.toLocaleString()} EGP</strong>
                <span>Balance Due</span>
              </div>
            </div>

            <div style={{ marginBottom: "1rem", fontSize: "0.92rem" }}>
              <div>
                <strong>Invoice Type:</strong> {detail.type} · <strong>Issued:</strong>{" "}
                {detail.issueDate} · <strong>Due:</strong> {detail.dueDate}
              </div>
              {detail.adjustmentNotes && (
                <div className="field-hint" style={{ marginTop: "0.35rem" }}>
                  Latest Admin Adjustment Note: <strong>{detail.adjustmentNotes}</strong>
                  {detail.lastAdjustedByName ? ` (by ${detail.lastAdjustedByName})` : ""}
                </div>
              )}
            </div>

            {detail.penalties.length > 0 && (
              <>
                <hr className="divider" />
                <h4>Adjustment & Penalty History</h4>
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
                      {detail.penalties.map((pen) => (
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

            {detail.payments.length > 0 && (
              <>
                <hr className="divider" />
                <h4>Payment History</h4>
                <div className="table-wrap" style={{ marginTop: "0.5rem" }}>
                  <table>
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Method</th>
                        <th>Reference</th>
                        <th>Amount</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detail.payments.map((p) => (
                        <tr key={p.paymentId}>
                          <td>{p.paymentDate}</td>
                          <td>{p.method}</td>
                          <td>{p.transactionRef || "—"}</td>
                          <td>{p.amountPaid.toLocaleString()} EGP</td>
                          <td>
                            <StatusBadge status={p.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            {canPay && (
              <>
                <hr className="divider" />
                <h4>Submit Online Payment</h4>
                {payError && <div className="alert alert-error">{payError}</div>}
                <form onSubmit={handlePaySubmit} className="form" noValidate>
                  <div className="form-row">
                    <label>
                      Payment Method *
                      <select
                        value={method}
                        onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                      >
                        {PAYMENT_METHOD_OPTIONS.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Amount to Pay (EGP) *
                      <input
                        type="number"
                        min={0.01}
                        max={maxPayable}
                        step="0.01"
                        required
                        value={amountPaid}
                        onKeyDown={(e) => blockInvalidNumericKeys(e, true)}
                        onChange={(e) => setAmountPaid(e.target.value)}
                      />
                      <span className="field-hint">
                        Max payable: {detail.balanceDue.toLocaleString()} EGP
                      </span>
                    </label>
                  </div>

                  <div className="modal-actions">
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => setAmountPaid(String(detail.balanceDue))}
                    >
                      Pay Full Balance
                    </button>
                    <button type="submit" className="btn btn-primary" disabled={submitting}>
                      {submitting ? "Processing Payment..." : "Confirm Payment"}
                    </button>
                  </div>
                </form>
              </>
            )}
          </>
        ) : null}

        <div className="modal-actions" style={{ marginTop: "1rem" }}>
          <button type="button" className="btn btn-outline" onClick={onClose} disabled={submitting}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
