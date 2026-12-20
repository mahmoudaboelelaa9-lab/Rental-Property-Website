import React, { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { BaseModal } from "../../../../components/modal/BaseModal";
import { InlineSpinner } from "../../../../components/skeleton";
import { useToast } from "../../../../hooks/useToast";
import { queryClient } from "../../../../hooks/queryClient";
import { queryKeys } from "../../../../hooks/queryKeys";
import { expenseFormSchema } from "../../../../schemas/marketplaceSchemas";
import { getErrorMessage } from "../../../../utils/ErrorHandling";
import {
  MAX_NUMERIC_VALUE,
  blockInvalidNumericKeys,
  getLocalDateOffsetStr,
  getLocalTodayStr,
} from "../../../../utils/validation";
import { expensesApi } from "../../../../services/apis/landlord/LandlordExpenseAPIs";
import type { LandlordExpense } from "../../../../types/dtos/ExpenseDtos";

interface Props {
  open: boolean;
  editingExpense: LandlordExpense | null;
  onClose: () => void;
  onSaved: (saved: LandlordExpense, isEdit: boolean) => void;
}

interface ExpenseValues {
  amount: number;
  expenseDate: string;
  description: string;
}

const ExpenseFormBody: React.FC<{
  editingExpense: LandlordExpense | null;
  busy: boolean;
  setBusy: (b: boolean) => void;
  onClose: () => void;
  onSaved: (saved: LandlordExpense, isEdit: boolean) => void;
}> = ({ editingExpense, busy, setBusy, onClose, onSaved }) => {
  const toast = useToast();
  const [serverError, setServerError] = useState("");

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ExpenseValues>({
    resolver: zodResolver(expenseFormSchema),
    defaultValues: {
      amount: editingExpense?.amount ?? (undefined as unknown as number),
      expenseDate: editingExpense?.expenseDate ?? getLocalTodayStr(),
      description: editingExpense?.description ?? "",
    },
  });

  const onSubmit = async (values: ExpenseValues) => {
    setServerError("");
    setBusy(true);
    try {
      if (editingExpense) {
        const updated = await expensesApi.updateManualExpense(editingExpense.expenseId, {
          amount: values.amount,
          expenseDate: values.expenseDate || null,
          description: values.description.trim(),
        });
        await queryClient.invalidateQueries({ queryKey: queryKeys.expenses.all });
        toast.success("Manual expense updated.");
        onSaved(updated, true);
      } else {
        const created = await expensesApi.createManualExpense({
          amount: values.amount,
          expenseDate: values.expenseDate || null,
          description: values.description.trim(),
        });
        await queryClient.invalidateQueries({ queryKey: queryKeys.expenses.all });
        toast.success("Manual expense saved.");
        onSaved(created, false);
      }
      onClose();
    } catch (err) {
      setServerError(getErrorMessage(err, "Failed to save expense."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {serverError && (
        <div className="alert alert-error" role="alert">
          {serverError}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="form" noValidate>
        <div className="form-row">
          <label htmlFor="expense-amount">
            Amount (EGP) *
            <input
              id="expense-amount"
              type="number"
              min={0.01}
              max={MAX_NUMERIC_VALUE}
              step="0.01"
              placeholder="e.g., 450"
              onKeyDown={(e) => blockInvalidNumericKeys(e, true)}
              aria-invalid={Boolean(errors.amount)}
              {...register("amount")}
            />
            {errors.amount && (
              <span className="field-error" role="alert">
                {errors.amount.message}
              </span>
            )}
          </label>

          <label htmlFor="expense-date">
            Expense Date *
            <input
              id="expense-date"
              type="date"
              min="2000-01-01"
              max={getLocalDateOffsetStr(1)}
              aria-invalid={Boolean(errors.expenseDate)}
              {...register("expenseDate")}
            />
            {errors.expenseDate && (
              <span className="field-error" role="alert">
                {errors.expenseDate.message}
              </span>
            )}
          </label>
        </div>

        <label htmlFor="expense-description">
          Description *
          <textarea
            id="expense-description"
            rows={3}
            maxLength={500}
            placeholder="e.g., Building security fee, HOA utilities, cleaning supplies..."
            aria-invalid={Boolean(errors.description)}
            {...register("description")}
          />
          {errors.description && (
            <span className="field-error" role="alert">
              {errors.description.message}
            </span>
          )}
        </label>

        <div className="modal-actions">
          <button type="button" className="btn btn-outline" disabled={busy} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy && <InlineSpinner />}
            {busy ? "Saving..." : editingExpense ? "Update Expense" : "Save Expense"}
          </button>
        </div>
      </form>
    </>
  );
};

export const ExpenseFormModal: React.FC<Props> = ({ open, editingExpense, onClose, onSaved }) => {
  const [busy, setBusy] = useState(false);

  return (
    <BaseModal
      open={open}
      title={editingExpense ? "Edit Manual Expense" : "Log Manual Property Expense"}
      subtitle="Manual entries are recorded under category Other. System-generated Maintenance, Service Order, and Penalty expenses remain read-only."
      busy={busy}
      onClose={onClose}
    >
      {open && (
        <ExpenseFormBody
          key={editingExpense ? `edit-${editingExpense.expenseId}` : "new-expense"}
          editingExpense={editingExpense}
          busy={busy}
          setBusy={setBusy}
          onClose={onClose}
          onSaved={onSaved}
        />
      )}
    </BaseModal>
  );
};
