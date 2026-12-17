import React, { useEffect, useState } from "react";
import { extractErrorMessage } from "../../../api/axiosClient";
import {
  MAX_NUMERIC_VALUE,
  blockInvalidNumericKeys,
  getLocalTodayStr,
  validateNumberRange,
} from "../../../utils/validation";
import { expensesApi } from "../api";
import type { LandlordExpense } from "../types";

interface Props {
  open: boolean;
  editingExpense: LandlordExpense | null;
  onClose: () => void;
  onSaved: (saved: LandlordExpense, isEdit: boolean) => void;
}

export const ExpenseFormModal: React.FC<Props> = ({
  open,
  editingExpense,
  onClose,
  onSaved,
}) => {
  const [amount, setAmount] = useState("");
  const [expenseDate, setExpenseDate] = useState(getLocalTodayStr());
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setError("");
    if (editingExpense) {
      setAmount(String(editingExpense.amount));
      setExpenseDate(editingExpense.expenseDate);
      setDescription(editingExpense.description || "");
    } else {
      setAmount("");
      setExpenseDate(getLocalTodayStr());
      setDescription("");
    }
  }, [open, editingExpense]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const amountErr = validateNumberRange(amount, "Amount", 0.01, MAX_NUMERIC_VALUE, {
      required: true,
    });
    if (amountErr) {
      setError(amountErr);
      return;
    }

    const trimmedDesc = description.trim();
    if (trimmedDesc.length < 3 || trimmedDesc.length > 500) {
      setError("Description must be between 3 and 500 characters.");
      return;
    }

    setSaving(true);
    try {
      if (editingExpense) {
        const updated = await expensesApi.updateManualExpense(editingExpense.expenseId, {
          amount: Number(amount),
          expenseDate: expenseDate || null,
          description: trimmedDesc,
        });
        onSaved(updated, true);
      } else {
        const created = await expensesApi.createManualExpense({
          amount: Number(amount),
          expenseDate: expenseDate || null,
          description: trimmedDesc,
        });
        onSaved(created, false);
      }
      onClose();
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to save expense."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      onClick={() => !saving && onClose()}
    >
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <h3>{editingExpense ? "Edit Manual Expense" : "Log Manual Property Expense"}</h3>
        <p className="subtitle" style={{ marginBottom: "1rem" }}>
          Manual entries are recorded under category <strong>Other</strong>. System-generated Maintenance, Service Order, and Penalty expenses remain read-only.
        </p>

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit} className="form">
          <div className="form-row">
            <label>
              Amount (EGP) *
              <input
                type="number"
                required
                min={0.01}
                max={MAX_NUMERIC_VALUE}
                step="0.01"
                placeholder="e.g., 450"
                value={amount}
                onKeyDown={(e) => blockInvalidNumericKeys(e, true)}
                onChange={(e) => setAmount(e.target.value)}
              />
            </label>

            <label>
              Expense Date *
              <input
                type="date"
                required
                min="2000-01-01"
                value={expenseDate}
                onChange={(e) => setExpenseDate(e.target.value)}
              />
            </label>
          </div>

          <label>
            Description *
            <textarea
              required
              rows={3}
              minLength={3}
              maxLength={500}
              placeholder="e.g., Building security fee, HOA utilities, cleaning supplies..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </label>

          <div className="modal-actions">
            <button
              type="button"
              className="btn btn-outline"
              disabled={saving}
              onClick={onClose}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "Saving..." : editingExpense ? "Update Expense" : "Save Expense"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
