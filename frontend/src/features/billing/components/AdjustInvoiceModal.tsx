import React, { useEffect, useState } from "react";
import { extractErrorMessage } from "../../../api/axiosClient";
import {
  blockInvalidNumericKeys,
  MAX_NUMERIC_VALUE,
  validateNumberRange,
} from "../../../utils/validation";
import { billingApi } from "../api";
import type { AdminInvoiceItem } from "../types";

interface Props {
  invoice: AdminInvoiceItem | null;
  onClose: () => void;
  onAdjusted: () => void;
}

export const AdjustInvoiceModal: React.FC<Props> = ({ invoice, onClose, onAdjusted }) => {
  const [direction, setDirection] = useState<"increase" | "decrease">("increase");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setDirection("increase");
    setAmount("");
    setReason("");
    setError("");
  }, [invoice?.invoiceId]);

  if (!invoice) return null;

  const parsedAmount = Number(amount);
  const validNumber = amount.trim() !== "" && Number.isFinite(parsedAmount) && parsedAmount > 0;
  const signedAdjustment = validNumber
    ? direction === "increase"
      ? parsedAmount
      : -parsedAmount
    : 0;
  const previewNewAmount = invoice.amountToPay + signedAdjustment;
  const wouldBeNegative = validNumber && previewNewAmount < 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const amtErr = validateNumberRange(amount, "Adjustment amount", 0.01, MAX_NUMERIC_VALUE, {
      required: true,
    });
    if (amtErr) {
      setError(amtErr);
      return;
    }

    if (wouldBeNegative) {
      setError("Decrease amount cannot exceed the current invoice amount.");
      return;
    }

    const trimmedReason = reason.trim();
    if (trimmedReason.length < 3 || trimmedReason.length > 300) {
      setError("Reason must be between 3 and 300 characters.");
      return;
    }

    setSubmitting(true);
    try {
      await billingApi.adjustAdminInvoice(invoice.invoiceId, {
        adjustmentAmount: signedAdjustment,
        reason: trimmedReason,
      });
      onAdjusted();
      onClose();
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to adjust invoice."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="adjust-invoice-title"
      onClick={() => !submitting && onClose()}
    >
      <div className="modal-card modal-card-lg" onClick={(e) => e.stopPropagation()}>
        <h3 id="adjust-invoice-title">Adjust Tenant Invoice (+/-)</h3>
        <p className="subtitle" style={{ marginBottom: "1rem" }}>
          Tenant: <strong>{invoice.tenantName}</strong> · Property:{" "}
          <strong>{invoice.propertyAddress}</strong> ({invoice.type})
        </p>

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit} className="form" noValidate>
          <div className="role-toggle">
            <button
              type="button"
              className={`role-option ${direction === "increase" ? "active" : ""}`}
              onClick={() => setDirection("increase")}
            >
              Increase Invoice (+)
            </button>
            <button
              type="button"
              className={`role-option ${direction === "decrease" ? "active" : ""}`}
              onClick={() => setDirection("decrease")}
            >
              Decrease Invoice (-)
            </button>
          </div>

          <label>
            {direction === "increase" ? "Surcharge / Fee Amount (EGP) *" : "Discount / Credit Amount (EGP) *"}
            <input
              type="number"
              min={0.01}
              max={direction === "decrease" ? Math.min(invoice.amountToPay, MAX_NUMERIC_VALUE) : MAX_NUMERIC_VALUE}
              step="0.01"
              required
              placeholder="Enter positive amount"
              value={amount}
              onKeyDown={(e) => blockInvalidNumericKeys(e, true)}
              onChange={(e) => setAmount(e.target.value)}
            />
          </label>

          <div className="spec-boxes">
            <div className="spec-box">
              <strong>{invoice.originalAmount.toLocaleString()} EGP</strong>
              <span>Original</span>
            </div>
            <div className="spec-box">
              <strong>{invoice.amountToPay.toLocaleString()} EGP</strong>
              <span>Current</span>
            </div>
            <div className="spec-box">
              <strong style={wouldBeNegative ? { color: "var(--badge-red-text)" } : undefined}>
                {previewNewAmount.toLocaleString()} EGP
              </strong>
              <span>New Amount</span>
            </div>
          </div>

          {wouldBeNegative && (
            <div className="alert alert-error" style={{ marginBottom: 0 }}>
              New invoice amount cannot be below 0 EGP.
            </div>
          )}

          <label>
            Mandatory Reason (logged in Penalty Audit Trail) *
            <textarea
              rows={3}
              required
              minLength={3}
              maxLength={300}
              placeholder="Explain why this invoice is being increased or decreased..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </label>

          <div className="modal-actions">
            <button type="button" className="btn btn-outline" disabled={submitting} onClick={onClose}>
              Cancel
            </button>
            <button
              type="submit"
              className={direction === "increase" ? "btn btn-danger" : "btn btn-primary"}
              disabled={submitting || wouldBeNegative}
            >
              {submitting
                ? "Applying..."
                : direction === "increase"
                ? "Apply Increase (+)"
                : "Apply Decrease (-)"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
