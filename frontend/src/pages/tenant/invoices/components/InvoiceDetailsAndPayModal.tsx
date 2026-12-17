import React, { useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { ErrorState } from "../../../../components/common/ErrorState";
import { BaseModal } from "../../../../components/modal/BaseModal";
import { DetailPageSkeleton, InlineSpinner } from "../../../../components/skeleton";
import { StatusBadge } from "../../../../components/StatusBadge";
import { useToast } from "../../../../hooks/useToast";
import { queryClient } from "../../../../hooks/queryClient";
import { queryKeys } from "../../../../hooks/queryKeys";
import { createPayInvoiceSchema } from "../../../../schemas/billingSchemas";
import { getErrorMessage } from "../../../../utils/ErrorHandling";
import { blockInvalidNumericKeys, MAX_NUMERIC_VALUE } from "../../../../utils/validation";
import { billingApi } from "../../../../services/apis/shared/BillingAPIs";
import {
  PAYMENT_METHOD_OPTIONS,
  type InvoiceDetail,
  type InvoicePaymentItem,
  type PaymentMethod,
} from "../../../../types/dtos/BillingDtos";

interface Props {
  invoiceId: number | null;
  onClose: () => void;
  onPaymentCompleted: () => void;
}

interface PayFormValues {
  method: PaymentMethod;
  amountPaid: number;
}

interface PaySectionProps {
  detail: InvoiceDetail;
  onSuccess: (res: {
    message: string;
    payment: InvoicePaymentItem;
    invoice: InvoiceDetail;
  }) => void;
}

const InvoicePayForm: React.FC<PaySectionProps> = ({ detail, onSuccess }) => {
  const [payError, setPayError] = useState("");
  const maxPayable = Math.min(detail.balanceDue, MAX_NUMERIC_VALUE);
  const schema = useMemo(() => createPayInvoiceSchema(Math.max(0.01, maxPayable)), [maxPayable]);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<PayFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      method: "Credit Card",
      amountPaid: detail.balanceDue > 0 ? detail.balanceDue : 0,
    },
  });

  const onPaySubmit = async (values: PayFormValues) => {
    setPayError("");
    try {
      const res = await billingApi.payInvoice(detail.invoiceId, {
        amountPaid: values.amountPaid,
        method: values.method,
      });
      await queryClient.invalidateQueries({ queryKey: queryKeys.billing.all });
      onSuccess(res);
    } catch (err) {
      setPayError(getErrorMessage(err, "Payment could not be completed."));
    }
  };

  return (
    <>
      <hr className="divider" />
      <h4>Submit Online Payment</h4>
      {payError && (
        <div className="alert alert-error" role="alert">
          {payError}
        </div>
      )}
      <form onSubmit={handleSubmit(onPaySubmit)} className="form" noValidate>
        <div className="form-row">
          <label htmlFor="pay-invoice-method">
            Payment Method *
            <select id="pay-invoice-method" {...register("method")}>
              {PAYMENT_METHOD_OPTIONS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </label>
          <label htmlFor="pay-invoice-amount">
            Amount to Pay (EGP) *
            <input
              id="pay-invoice-amount"
              type="number"
              min={0.01}
              max={maxPayable}
              step="0.01"
              onKeyDown={(e) => blockInvalidNumericKeys(e, true)}
              aria-invalid={Boolean(errors.amountPaid)}
              {...register("amountPaid")}
            />
            <span className="field-hint">
              Max payable: {detail.balanceDue.toLocaleString()} EGP
            </span>
            {errors.amountPaid && (
              <span className="field-error" role="alert">
                {errors.amountPaid.message}
              </span>
            )}
          </label>
        </div>

        <div className="modal-actions">
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => setValue("amountPaid", detail.balanceDue, { shouldValidate: true })}
          >
            Pay Full Balance
          </button>
          <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
            {isSubmitting && <InlineSpinner />}
            {isSubmitting ? "Processing Payment..." : "Confirm Payment"}
          </button>
        </div>
      </form>
    </>
  );
};

const InvoiceDetailsModalContent: React.FC<{
  invoiceId: number;
  onClose: () => void;
  onPaymentCompleted: () => void;
}> = ({ invoiceId, onClose, onPaymentCompleted }) => {
  const toast = useToast();
  const [localDetail, setLocalDetail] = useState<InvoiceDetail | null>(null);
  const [receipt, setReceipt] = useState<{
    message: string;
    payment: InvoicePaymentItem;
  } | null>(null);

  const detailQuery = useQuery({
    queryKey: queryKeys.billing.invoiceDetail(invoiceId),
    queryFn: ({ signal }) => billingApi.getInvoiceById(invoiceId, signal),
  });

  const detail = localDetail ?? detailQuery.data ?? null;
  const canPay =
    detail != null &&
    detail.balanceDue > 0 &&
    (detail.status === "Unpaid" ||
      detail.status === "Partially Paid" ||
      detail.status === "Overdue");

  return (
    <>
      {detailQuery.isPending ? (
        <DetailPageSkeleton showStats={false} label="Loading invoice details..." />
      ) : detailQuery.isError ? (
        <ErrorState error={detailQuery.error} onRetry={() => void detailQuery.refetch()} />
      ) : detail ? (
        <>
          <div className="property-card-top" style={{ marginBottom: "0.75rem" }}>
            <p className="subtitle" style={{ margin: 0 }}>
              <strong>{detail.propertyAddress}</strong> ({detail.district}) · Landlord:{" "}
              <strong>{detail.landlordName}</strong>
            </p>
            <StatusBadge status={detail.status} />
          </div>

          {receipt && (
            <div className="alert alert-success" role="status">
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
            <InvoicePayForm
              key={`${detail.invoiceId}-${detail.balanceDue}`}
              detail={detail}
              onSuccess={(res) => {
                setLocalDetail(res.invoice);
                setReceipt({ message: res.message, payment: res.payment });
                toast.success("Payment confirmed.");
                onPaymentCompleted();
              }}
            />
          )}
        </>
      ) : null}

      <div className="modal-actions" style={{ marginTop: "1rem" }}>
        <button type="button" className="btn btn-outline" onClick={onClose}>
          Close
        </button>
      </div>
    </>
  );
};

export const InvoiceDetailsAndPayModal: React.FC<Props> = ({
  invoiceId,
  onClose,
  onPaymentCompleted,
}) => {
  return (
    <BaseModal
      open={invoiceId != null}
      title="Invoice Details & Payment"
      titleId="tenant-invoice-modal-title"
      size="lg"
      showCloseButton
      onClose={onClose}
    >
      {invoiceId != null && (
        <InvoiceDetailsModalContent
          key={invoiceId}
          invoiceId={invoiceId}
          onClose={onClose}
          onPaymentCompleted={onPaymentCompleted}
        />
      )}
    </BaseModal>
  );
};
