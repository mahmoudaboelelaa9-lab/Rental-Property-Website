import React from "react";
import { BaseModal } from "../../../../components/modal/BaseModal";
import { StatusBadge } from "../../../../components/StatusBadge";
import type { InvoiceDetail, InvoicePaymentItem } from "../../../../types/dtos/BillingDtos";

interface AdminInvoiceDetailModalProps {
  invoice: InvoiceDetail | null;
  busy: boolean;
  onClose: () => void;
  onRequestRefund: (payment: InvoicePaymentItem) => void;
}

export const AdminInvoiceDetailModal: React.FC<AdminInvoiceDetailModalProps> = ({
  invoice,
  busy,
  onClose,
  onRequestRefund,
}) => {
  return (
    <BaseModal
      open={invoice !== null}
      title="Invoice Audit & Payments"
      subtitle={
        invoice
          ? `Tenant: ${invoice.tenantName} · Property: ${invoice.propertyAddress} (${invoice.district})`
          : undefined
      }
      titleId="admin-invoice-detail-title"
      size="lg"
      busy={busy}
      onClose={onClose}
    >
      {invoice && (
        <div>
          <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: "0.75rem" }}>
            <StatusBadge status={invoice.status} />
          </div>

          <div className="spec-boxes" style={{ marginBottom: "1rem" }}>
            <div className="spec-box">
              <strong>{invoice.originalAmount.toLocaleString()} EGP</strong>
              <span>Original</span>
            </div>
            <div className="spec-box">
              <strong>
                {invoice.adjustmentTotal >= 0 ? "+" : ""}
                {invoice.adjustmentTotal.toLocaleString()} EGP
              </strong>
              <span>Net Adj.</span>
            </div>
            <div className="spec-box">
              <strong>{invoice.paidAmount.toLocaleString()} EGP</strong>
              <span>Paid</span>
            </div>
            <div className="spec-box">
              <strong>{invoice.balanceDue.toLocaleString()} EGP</strong>
              <span>Balance</span>
            </div>
          </div>

          <h4>Payment History ({invoice.payments.length})</h4>
          {invoice.payments.length === 0 ? (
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
                  {invoice.payments.map((p) => (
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
                            onClick={() => onRequestRefund(p)}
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

          {invoice.penalties.length > 0 && (
            <>
              <hr className="divider" />
              <h4>Adjustment & Penalty Audit ({invoice.penalties.length})</h4>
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
                    {invoice.penalties.map((pen) => (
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
            <button type="button" className="btn btn-outline" onClick={onClose}>
              Close
            </button>
          </div>
        </div>
      )}
    </BaseModal>
  );
};
