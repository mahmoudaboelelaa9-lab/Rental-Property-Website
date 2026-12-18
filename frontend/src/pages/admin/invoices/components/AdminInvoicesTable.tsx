import React from "react";
import { Link } from "react-router-dom";
import { StatusBadge } from "../../../../components/StatusBadge";
import { ROUTES } from "../../../../constants/routes";
import type { AdminInvoiceItem } from "../../../../types/dtos/BillingDtos";

interface AdminInvoicesTableProps {
  items: AdminInvoiceItem[];
  loadingDetail: boolean;
  onOpenDetail: (invoiceId: number) => void;
  onOpenAdjust: (invoice: AdminInvoiceItem) => void;
  onOpenCancel: (invoice: AdminInvoiceItem) => void;
}

export const AdminInvoicesTable: React.FC<AdminInvoicesTableProps> = ({
  items,
  loadingDetail,
  onOpenDetail,
  onOpenAdjust,
  onOpenCancel,
}) => {
  return (
    <div className="table-wrap">
      <table data-testid="admin-invoices-table">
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
            const isCancelled = inv.status === "Cancelled";
            const isPaid = inv.status === "Paid" || inv.balanceDue <= 0;
            const canCancel = !isCancelled && inv.paidAmount === 0;

            return (
              <tr key={inv.invoiceId}>
                <td>
                  <Link to={ROUTES.USER_PROFILE(inv.tenantId)}>{inv.tenantName}</Link>
                  {inv.tenantUserName && <div className="field-hint">@{inv.tenantUserName}</div>}
                </td>
                <td>
                  <Link to={ROUTES.PROPERTY_DETAIL(inv.propertyId)}>{inv.propertyAddress}</Link>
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
                      onClick={() => onOpenDetail(inv.invoiceId)}
                    >
                      Payments
                    </button>
                    {!isCancelled && (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={isPaid}
                        title={
                          isPaid
                            ? "Cannot adjust a fully paid invoice. Apply discounts to an upcoming unpaid invoice or issue a separate Penalty Adjustment invoice instead."
                            : "Adjust invoice amount (+/-)"
                        }
                        onClick={() => {
                          if (!isPaid) onOpenAdjust(inv);
                        }}
                      >
                        Adjust (+/-)
                      </button>
                    )}
                    {canCancel && (
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => onOpenCancel(inv)}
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
  );
};
