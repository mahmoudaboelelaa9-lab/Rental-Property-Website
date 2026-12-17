import React, { useEffect, useMemo, useState } from "react";
import { NavLink } from "react-router-dom";
import { extractErrorMessage } from "../../../api/axiosClient";
import { ConfirmDialog } from "../../../components/ConfirmDialog";
import { StatusBadge } from "../../../components/StatusBadge";
import { expensesApi } from "../api";
import { ExpenseFormModal } from "../components/ExpenseFormModal";
import type { ExpenseCategory, LandlordExpense } from "../types";

const CATEGORIES: ExpenseCategory[] = ["Maintenance", "Service Order", "Penalty", "Other"];

export const LandlordExpensesPage: React.FC = () => {
  const [allExpenses, setAllExpenses] = useState<LandlordExpense[]>([]);
  const [expenses, setExpenses] = useState<LandlordExpense[]>([]);
  const [categoryFilter, setCategoryFilter] = useState<string>("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<LandlordExpense | null>(null);
  const [deletingExpense, setDeletingExpense] = useState<LandlordExpense | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  const loadExpenses = async (opts?: { category?: string; from?: string; to?: string }) => {
    const activeCat = opts?.category !== undefined ? opts.category : categoryFilter;
    const activeFrom = opts?.from !== undefined ? opts.from : fromDate;
    const activeTo = opts?.to !== undefined ? opts.to : toDate;

    if (activeFrom && activeTo && activeFrom > activeTo) {
      setError("Start date cannot be after end date.");
      return;
    }

    setLoading(true);
    setError("");
    try {
      const [filteredData, unfilteredForPills] = await Promise.all([
        expensesApi.getMyExpenses({
          category: activeCat || undefined,
          from: activeFrom || undefined,
          to: activeTo || undefined,
        }),
        expensesApi.getMyExpenses({
          from: activeFrom || undefined,
          to: activeTo || undefined,
        }),
      ]);
      setExpenses(filteredData);
      setAllExpenses(unfilteredForPills);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load property expenses."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadExpenses();
  }, [categoryFilter]);

  const categorySummary = useMemo(() => {
    const map = new Map<string, { count: number; total: number }>();
    for (const cat of CATEGORIES) {
      map.set(cat, { count: 0, total: 0 });
    }
    for (const e of allExpenses) {
      const entry = map.get(e.category) ?? { count: 0, total: 0 };
      entry.count += 1;
      entry.total += e.amount;
      map.set(e.category, entry);
    }
    return map;
  }, [allExpenses]);

  const totalAll = useMemo(
    () => allExpenses.reduce((sum, e) => sum + e.amount, 0),
    [allExpenses]
  );

  const handleDeleteConfirm = async () => {
    if (!deletingExpense) return;
    setDeletingBusy(true);
    setError("");
    setSuccess("");
    try {
      await expensesApi.deleteManualExpense(deletingExpense.expenseId);
      setSuccess("Manual expense deleted successfully.");
      setDeletingExpense(null);
      await loadExpenses();
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to delete expense."));
    } finally {
      setDeletingBusy(false);
    }
  };

  const renderSourceDetail = (e: LandlordExpense) => {
    if (e.orderSummary) return `Order: ${e.orderSummary}`;
    if (e.maintenanceSummary) return `Maintenance: ${e.maintenanceSummary}`;
    if (e.penaltyReason) return `Penalty: ${e.penaltyReason}`;
    return e.isManual ? "Manual landlord entry" : "System record";
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h2>Property Expenses</h2>
          <p className="subtitle">
            Landlord-only expense ledger combining Maintenance, Service Orders, Penalties, and manual Other costs
          </p>
        </div>
        <div className="action-row">
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => loadExpenses()}
          >
            Refresh
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setEditingExpense(null);
              setError("");
              setSuccess("");
              setModalOpen(true);
            }}
          >
            + Log Manual Expense
          </button>
        </div>
      </div>

      <div className="subnav-links" aria-label="Landlord finance navigation">
        <NavLink
          to="/landlord/expenses"
          className={({ isActive }) => `subnav-link${isActive ? " active" : ""}`}
        >
          Property Expenses
        </NavLink>
        <NavLink
          to="/landlord/finance"
          className={({ isActive }) => `subnav-link${isActive ? " active" : ""}`}
        >
          Financial Summary
        </NavLink>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <div className="category-summary-pills" role="group" aria-label="Expense category summary">
        <button
          type="button"
          className={`category-summary-pill${categoryFilter === "" ? " active" : ""}`}
          onClick={() => setCategoryFilter("")}
        >
          <span className="pill-title">All Categories ({allExpenses.length})</span>
          <strong className="pill-amount">{totalAll.toLocaleString()} EGP</strong>
        </button>

        {CATEGORIES.map((cat) => {
          const stat = categorySummary.get(cat) ?? { count: 0, total: 0 };
          return (
            <button
              key={cat}
              type="button"
              className={`category-summary-pill${categoryFilter === cat ? " active" : ""}`}
              onClick={() => setCategoryFilter(cat)}
            >
              <span className="pill-title">
                {cat} ({stat.count})
              </span>
              <strong className="pill-amount">{stat.total.toLocaleString()} EGP</strong>
            </button>
          );
        })}
      </div>

      <div className="card">
        <form
          className="toolbar"
          onSubmit={(e) => {
            e.preventDefault();
            loadExpenses();
          }}
        >
          <label className="toolbar-date-field">
            From Date
            <input
              type="date"
              aria-label="From date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
            />
          </label>

          <label className="toolbar-date-field">
            To Date
            <input
              type="date"
              aria-label="To date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
            />
          </label>

          <button type="submit" className="btn btn-primary">
            Apply Dates
          </button>

          {(fromDate || toDate || categoryFilter) && (
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => {
                setCategoryFilter("");
                setFromDate("");
                setToDate("");
                loadExpenses({ category: "", from: "", to: "" });
              }}
            >
              Reset Filters
            </button>
          )}
        </form>

        {loading ? (
          <p>Loading property expenses...</p>
        ) : expenses.length === 0 ? (
          <p className="subtitle" style={{ margin: 0 }}>
            No expenses found for the current filters.
          </p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Category</th>
                  <th>Description & Source</th>
                  <th>Amount</th>
                  <th>Origin</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {expenses.map((exp) => (
                  <tr key={exp.expenseId}>
                    <td>
                      <strong>{exp.expenseDate}</strong>
                    </td>
                    <td>
                      <StatusBadge status={exp.category} />
                    </td>
                    <td>
                      <div>{exp.description || "—"}</div>
                      <div className="field-hint">{renderSourceDetail(exp)}</div>
                    </td>
                    <td>
                      <strong>{exp.amount.toLocaleString()} EGP</strong>
                    </td>
                    <td>
                      <StatusBadge status={exp.isManual ? "Manual" : "Auto-Logged"} />
                    </td>
                    <td>
                      {exp.isManual ? (
                        <div className="action-row">
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => {
                              setEditingExpense(exp);
                              setError("");
                              setSuccess("");
                              setModalOpen(true);
                            }}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => setDeletingExpense(exp)}
                          >
                            Delete
                          </button>
                        </div>
                      ) : (
                        <span className="field-hint">Audit locked</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ExpenseFormModal
        open={modalOpen}
        editingExpense={editingExpense}
        onClose={() => setModalOpen(false)}
        onSaved={(_saved, isEdit) => {
          setSuccess(
            isEdit
              ? "Manual expense updated successfully."
              : "Manual expense logged successfully."
          );
          loadExpenses();
        }}
      />

      <ConfirmDialog
        open={Boolean(deletingExpense)}
        title="Delete Manual Expense?"
        message={
          deletingExpense
            ? `Delete "${deletingExpense.description || "Other expense"}" (${deletingExpense.amount.toLocaleString()} EGP)? This action cannot be undone.`
            : ""
        }
        confirmLabel="Delete Expense"
        confirmVariant="danger"
        busy={deletingBusy}
        onCancel={() => setDeletingExpense(null)}
        onConfirm={handleDeleteConfirm}
      />
    </div>
  );
};
