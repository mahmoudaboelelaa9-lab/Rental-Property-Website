import React, { useEffect, useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { BaseModal } from "../../../../components/modal/BaseModal";
import { InlineSpinner } from "../../../../components/skeleton";
import { MAX_NUMERIC_VALUE } from "../../../../constants/validation";
import { useToast } from "../../../../hooks/useToast";
import { queryClient } from "../../../../hooks/queryClient";
import { queryKeys } from "../../../../hooks/queryKeys";
import { createAdjustInvoiceSchema } from "../../../../schemas/billingSchemas";
import { getErrorMessage } from "../../../../utils/ErrorHandling";
import { blockInvalidNumericKeys } from "../../../../utils/validation";
import { billingApi } from "../../../../services/apis/shared/BillingAPIs";
import type { AdminInvoiceItem } from "../../../../types/dtos/BillingDtos";

interface Props {
  invoice: AdminInvoiceItem | null;
  onClose: () => void;
  onAdjusted: () => void;
}

interface AdjustFormValues {
  amount: number;
  reason: string;
}

export const AdjustInvoiceModal: React.FC<Props> = ({ invoice, onClose, onAdjusted }) => {
  const toast = useToast();
  const [direction, setDirection] = useState<"increase" | "decrease">("increase");
  const [serverError, setServerError] = useState("");

  const currentAmount = invoice?.amountToPay ?? 0;
  const paidAmount = invoice?.paidAmount ?? 0;
  const balanceDue = Math.max(0, invoice?.balanceDue ?? currentAmount - paidAmount);
  const isFullyPaid = Boolean(invoice && (invoice.status === "Paid" || balanceDue <= 0));

  const schema = useMemo(
    () => createAdjustInvoiceSchema(direction, balanceDue),
    [direction, balanceDue]
  );

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<AdjustFormValues>({
    resolver: zodResolver(schema),
    defaultValues: { amount: 0, reason: "" },
  });

  useEffect(() => {
    reset({ amount: undefined as unknown as number, reason: "" });
  }, [invoice?.invoiceId, reset]);

  const rawAmount = Number(useWatch({ control, name: "amount" }));
  const validNumber = Number.isFinite(rawAmount) && rawAmount > 0;
  const signedAdjustment = validNumber ? (direction === "increase" ? rawAmount : -rawAmount) : 0;
  const previewNewAmount = currentAmount + signedAdjustment;
  const wouldBeNegative = validNumber && previewNewAmount < 0;
  const exceedsRemainingBalance = validNumber && direction === "decrease" && rawAmount > balanceDue;

  const onSubmit = async (values: AdjustFormValues) => {
    if (!invoice) return;
    setServerError("");

    if (isFullyPaid) {
      setServerError(
        "Cannot adjust a fully paid invoice. Apply discounts to an upcoming unpaid invoice or issue a separate Penalty Adjustment invoice instead."
      );
      return;
    }

    if (direction === "decrease" && values.amount > balanceDue) {
      setServerError(
        `Cannot deduct more than the remaining unpaid balance (${balanceDue.toLocaleString()} EGP). Apply any extra discount to an upcoming unpaid invoice instead.`
      );
      return;
    }

    const adjustmentAmount = direction === "increase" ? values.amount : -values.amount;
    try {
      await billingApi.adjustAdminInvoice(invoice.invoiceId, {
        adjustmentAmount,
        reason: values.reason.trim(),
      });
      await queryClient.invalidateQueries({ queryKey: queryKeys.billing.all });
      toast.success("Tenant invoice adjusted and logged to audit trail.");
      onAdjusted();
      onClose();
    } catch (err) {
      setServerError(getErrorMessage(err, "Failed to adjust invoice."));
    }
  };

  return (
    <BaseModal
      open={Boolean(invoice)}
      title="Adjust Tenant Invoice (+/-)"
      subtitle={
        invoice
          ? `Tenant: ${invoice.tenantName} · Property: ${invoice.propertyAddress} (${invoice.type})`
          : undefined
      }
      titleId="adjust-invoice-title"
      size="lg"
      busy={isSubmitting}
      onClose={onClose}
    >
      {invoice && (
        <>
          {isFullyPaid && (
            <div className="alert alert-warning" role="alert">
              Cannot adjust a fully paid invoice. Apply discounts to an upcoming unpaid invoice or
              issue a separate Penalty Adjustment invoice instead.
            </div>
          )}

          {serverError && (
            <div className="alert alert-error" role="alert">
              {serverError}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="form" noValidate>
            <div className="role-toggle">
              <button
                type="button"
                className={`role-option ${direction === "increase" ? "active" : ""}`}
                disabled={isFullyPaid}
                onClick={() => setDirection("increase")}
              >
                Increase Invoice (+)
              </button>
              <button
                type="button"
                className={`role-option ${direction === "decrease" ? "active" : ""}`}
                disabled={isFullyPaid}
                onClick={() => setDirection("decrease")}
              >
                Decrease Invoice (-)
              </button>
            </div>

            <label htmlFor="adjust-invoice-amount">
              {direction === "increase"
                ? "Surcharge / Fee Amount (EGP) *"
                : "Discount / Credit Amount (EGP) *"}
              <input
                id="adjust-invoice-amount"
                type="number"
                min={0.01}
                max={
                  direction === "decrease"
                    ? Math.min(balanceDue, MAX_NUMERIC_VALUE)
                    : MAX_NUMERIC_VALUE
                }
                step="0.01"
                disabled={isFullyPaid}
                placeholder="Enter positive amount"
                onKeyDown={(e) => blockInvalidNumericKeys(e, true)}
                aria-invalid={Boolean(errors.amount)}
                {...register("amount")}
              />
              {direction === "decrease" && !isFullyPaid && (
                <span className="field-hint">
                  Max deductible: {balanceDue.toLocaleString()} EGP
                </span>
              )}
              {errors.amount && (
                <span className="field-error" role="alert">
                  {errors.amount.message}
                </span>
              )}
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
                <strong>{balanceDue.toLocaleString()} EGP</strong>
                <span>Remaining Balance</span>
              </div>
              <div className="spec-box">
                <strong
                  style={
                    wouldBeNegative || exceedsRemainingBalance
                      ? { color: "var(--badge-red-text)" }
                      : undefined
                  }
                >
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

            {!wouldBeNegative && exceedsRemainingBalance && (
              <div className="alert alert-error" style={{ marginBottom: 0 }}>
                Cannot deduct more than the remaining unpaid balance ({balanceDue.toLocaleString()}{" "}
                EGP). Apply any extra discount to an upcoming unpaid invoice instead.
              </div>
            )}

            <label htmlFor="adjust-invoice-reason">
              Mandatory Reason (logged in Penalty Audit Trail) *
              <textarea
                id="adjust-invoice-reason"
                rows={3}
                maxLength={300}
                disabled={isFullyPaid}
                placeholder="Explain why this invoice is being increased or decreased..."
                aria-invalid={Boolean(errors.reason)}
                {...register("reason")}
              />
              {errors.reason && (
                <span className="field-error" role="alert">
                  {errors.reason.message}
                </span>
              )}
            </label>

            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-outline"
                disabled={isSubmitting}
                onClick={onClose}
              >
                Cancel
              </button>
              <button
                type="submit"
                className={direction === "increase" ? "btn btn-danger" : "btn btn-primary"}
                disabled={isSubmitting || isFullyPaid || wouldBeNegative || exceedsRemainingBalance}
              >
                {isSubmitting && <InlineSpinner />}
                {isSubmitting
                  ? "Applying..."
                  : direction === "increase"
                    ? "Apply Increase (+)"
                    : "Apply Decrease (-)"}
              </button>
            </div>
          </form>
        </>
      )}
    </BaseModal>
  );
};
