import React, { useMemo, useState } from "react";
import { NavLink } from "react-router-dom";
import { EmptyState } from "../../../components/common/EmptyState";
import { ErrorState } from "../../../components/common/ErrorState";
import { PageSeo } from "../../../components/common/PageSeo";
import { Pagination } from "../../../components/common/Pagination";
import { ConfirmModal } from "../../../components/modal/ConfirmModal";
import { TableSkeleton } from "../../../components/skeleton";
import { DEFAULT_PAGE_SIZE } from "../../../constants/pagination";
import { ROUTES } from "../../../constants/routes";
import { useAuthQuery } from "../../../hooks/useAuthQuery";
import { useToast } from "../../../hooks/useToast";
import { queryClient } from "../../../hooks/queryClient";
import { queryKeys } from "../../../hooks/queryKeys";
import { getErrorMessage } from "../../../utils/ErrorHandling";
import { expensesApi } from "../../../services/apis/landlord/LandlordExpenseAPIs";
import { ExpenseFormModal } from "./components/ExpenseFormModal";
import { LandlordExpensesTable } from "./components/LandlordExpensesTable";
import type { ExpenseCategory, LandlordExpense } from "../../../types/dtos/ExpenseDtos";
import styles from "./LandlordExpensesPage.module.css";

const CATEGORIES: ExpenseCategory[] = ["Maintenance", "Service Order", "Penalty", "Other"];

export const LandlordExpensesPage: React.FC = () => {
  const toast = useToast();

  const [categoryFilter, setCategoryFilter] = useState<string>("");
  const [draftFromDate, setDraftFromDate] = useState("");
  const [draftToDate, setDraftToDate] = useState("");
  const [appliedFromDate, setAppliedFromDate] = useState("");
  const [appliedToDate, setAppliedToDate] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<LandlordExpense | null>(null);
  const [deletingExpense, setDeletingExpense] = useState<LandlordExpense | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  const listParams = useMemo(
    () => ({
      category: categoryFilter || undefined,
      from: appliedFromDate || undefined,
      to: appliedToDate || undefined,
      pageNumber: page,
      pageSize,
    }),
    [categoryFilter, appliedFromDate, appliedToDate, page, pageSize]
  );

  const allDateParams = useMemo(
    () => ({
      from: appliedFromDate || undefined,
      to: appliedToDate || undefined,
    }),
    [appliedFromDate, appliedToDate]
  );

  const listQuery = useAuthQuery(
    (signal) => expensesApi.getMyExpensesPaged(listParams, signal),
    queryKeys.expenses.landlordList(listParams)
  );

  const allForPillsQuery = useAuthQuery(
    (signal) => expensesApi.getMyExpenses(allDateParams, signal),
    queryKeys.expenses.landlordList({ scope: "pills", ...allDateParams })
  );

  const expenses = listQuery.data?.items ?? [];
  const allExpenses = useMemo(() => allForPillsQuery.data ?? [], [allForPillsQuery.data]);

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

  const totalAll = useMemo(() => allExpenses.reduce((sum, e) => sum + e.amount, 0), [allExpenses]);

  const handleApplyDates = (e: React.FormEvent) => {
    e.preventDefault();
    if (draftFromDate && draftToDate && draftFromDate > draftToDate) {
      toast.warning("Start date cannot be after end date.");
      return;
    }
    setAppliedFromDate(draftFromDate);
    setAppliedToDate(draftToDate);
    setPage(1);
  };

  const handleResetFilters = () => {
    setCategoryFilter("");
    setDraftFromDate("");
    setDraftToDate("");
    setAppliedFromDate("");
    setAppliedToDate("");
    setPage(1);
  };

  const handleDeleteConfirm = async () => {
    if (!deletingExpense) return;
    setDeletingBusy(true);
    try {
      await expensesApi.deleteManualExpense(deletingExpense.expenseId);
      toast.success("Manual expense deleted successfully.");
      setDeletingExpense(null);
      await queryClient.invalidateQueries({ queryKey: queryKeys.expenses.all });
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to delete expense."));
    } finally {
      setDeletingBusy(false);
    }
  };

  return (
    <div className={styles.pageContainer}>
      <PageSeo title="Property Expenses" />
      <div className="page-header">
        <div>
          <h2>Property Expenses</h2>
          <p className="subtitle">
            Landlord-only expense ledger combining Maintenance, Service Orders, Penalties, and
            manual Other costs
            {listQuery.isFetching && !listQuery.isPending ? " · Refreshing..." : ""}
          </p>
        </div>
        <div className="action-row">
          <button type="button" className="btn btn-outline" onClick={listQuery.refetch}>
            Refresh
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setEditingExpense(null);
              setModalOpen(true);
            }}
          >
            + Log Manual Expense
          </button>
        </div>
      </div>

      <div className="subnav-links" aria-label="Landlord finance navigation">
        <NavLink
          to={ROUTES.LANDLORD.EXPENSES}
          className={({ isActive }) => `subnav-link${isActive ? " active" : ""}`}
        >
          Property Expenses
        </NavLink>
        <NavLink
          to={ROUTES.LANDLORD.FINANCE}
          className={({ isActive }) => `subnav-link${isActive ? " active" : ""}`}
        >
          Financial Summary
        </NavLink>
      </div>

      <div className="category-summary-pills" role="group" aria-label="Expense category summary">
        <button
          type="button"
          className={`category-summary-pill${categoryFilter === "" ? " active" : ""}`}
          onClick={() => {
            setCategoryFilter("");
            setPage(1);
          }}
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
              onClick={() => {
                setCategoryFilter(cat);
                setPage(1);
              }}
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
        <form className="toolbar" onSubmit={handleApplyDates}>
          <label htmlFor="exp-from" className="toolbar-date-field">
            From Date
            <input
              id="exp-from"
              type="date"
              aria-label="From date"
              value={draftFromDate}
              onChange={(e) => setDraftFromDate(e.target.value)}
            />
          </label>

          <label htmlFor="exp-to" className="toolbar-date-field">
            To Date
            <input
              id="exp-to"
              type="date"
              aria-label="To date"
              value={draftToDate}
              onChange={(e) => setDraftToDate(e.target.value)}
            />
          </label>

          <button type="submit" className="btn btn-primary">
            Apply Dates
          </button>

          {(draftFromDate || draftToDate || categoryFilter) && (
            <button type="button" className="btn btn-outline" onClick={handleResetFilters}>
              Reset Filters
            </button>
          )}
        </form>

        {listQuery.isPending && !listQuery.data ? (
          <TableSkeleton rows={5} columns={6} label="Loading property expenses..." />
        ) : listQuery.isError && !listQuery.data ? (
          <ErrorState
            error={listQuery.error}
            fallbackMessage="Failed to load property expenses."
            onRetry={listQuery.refetch}
          />
        ) : expenses.length === 0 ? (
          <EmptyState
            title="No expenses found"
            description="No expenses match the current filters."
          />
        ) : (
          <>
            <LandlordExpensesTable
              expenses={expenses}
              onEdit={(exp) => {
                setEditingExpense(exp);
                setModalOpen(true);
              }}
              onDelete={setDeletingExpense}
            />

            {listQuery.data && (
              <Pagination
                page={listQuery.data.page}
                totalPages={listQuery.data.totalPages}
                totalCount={listQuery.data.totalCount}
                pageSize={listQuery.data.pageSize}
                onPageChange={setPage}
                onPageSizeChange={(next) => {
                  setPageSize(next);
                  setPage(1);
                }}
              />
            )}
          </>
        )}
      </div>

      <ExpenseFormModal
        open={modalOpen}
        editingExpense={editingExpense}
        onClose={() => setModalOpen(false)}
        onSaved={(_saved, isEdit) => {
          toast.success(
            isEdit ? "Manual expense updated successfully." : "Manual expense logged successfully."
          );
          void queryClient.invalidateQueries({ queryKey: queryKeys.expenses.all });
        }}
      />

      <ConfirmModal
        open={Boolean(deletingExpense)}
        title="Delete Manual Expense?"
        message={
          deletingExpense
            ? `Delete "${deletingExpense.description || "Other expense"}" (${deletingExpense.amount.toLocaleString()} EGP)? This action cannot be undone.`
            : ""
        }
        confirmLabel="Delete Expense"
        variant="danger"
        busy={deletingBusy}
        onCancel={() => setDeletingExpense(null)}
        onConfirm={handleDeleteConfirm}
      />
    </div>
  );
};
