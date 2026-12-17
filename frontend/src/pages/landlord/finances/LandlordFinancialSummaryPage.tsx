import React, { useMemo, useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { EmptyState } from "../../../components/common/EmptyState";
import { ErrorState } from "../../../components/common/ErrorState";
import { PageSeo } from "../../../components/common/PageSeo";
import { ChartSkeleton, StatCardSkeleton } from "../../../components/skeleton";
import { StatusBadge } from "../../../components/StatusBadge";
import { ROUTES } from "../../../constants/routes";
import { useAuthQuery } from "../../../hooks/useAuthQuery";
import { useToast } from "../../../hooks/useToast";
import { queryKeys } from "../../../hooks/queryKeys";
import { getLocalTodayStr } from "../../../utils/validation";
import { expensesApi } from "../../../services/apis/landlord/LandlordExpenseAPIs";
import { ExpenseCategoryPieChart } from "./components/ExpenseCategoryPieChart";
import styles from "./LandlordFinancialSummaryPage.module.css";

export const LandlordFinancialSummaryPage: React.FC = () => {
  const toast = useToast();
  const [draftFromDate, setDraftFromDate] = useState("");
  const [draftToDate, setDraftToDate] = useState("");
  const [appliedFromDate, setAppliedFromDate] = useState("");
  const [appliedToDate, setAppliedToDate] = useState("");

  const params = useMemo(
    () => ({
      from: appliedFromDate || undefined,
      to: appliedToDate || undefined,
    }),
    [appliedFromDate, appliedToDate]
  );

  const {
    data: summary,
    isPending,
    isFetching,
    isError,
    error,
    refetch,
  } = useAuthQuery(
    (signal) => expensesApi.getFinancialSummary(params, signal),
    queryKeys.expenses.financialSummary(params)
  );

  const handleApplyRange = (e: React.FormEvent) => {
    e.preventDefault();
    if (draftFromDate && draftToDate && draftFromDate > draftToDate) {
      toast.warning("Start date cannot be after end date.");
      return;
    }
    setAppliedFromDate(draftFromDate);
    setAppliedToDate(draftToDate);
  };

  const applyPreset = (preset: "all" | "month" | "90days" | "year") => {
    const today = getLocalTodayStr();
    if (preset === "all") {
      setDraftFromDate("");
      setDraftToDate("");
      setAppliedFromDate("");
      setAppliedToDate("");
      return;
    }
    if (preset === "month") {
      const start = `${today.slice(0, 7)}-01`;
      setDraftFromDate(start);
      setDraftToDate(today);
      setAppliedFromDate(start);
      setAppliedToDate(today);
      return;
    }
    if (preset === "year") {
      const start = `${today.slice(0, 4)}-01-01`;
      setDraftFromDate(start);
      setDraftToDate(today);
      setAppliedFromDate(start);
      setAppliedToDate(today);
      return;
    }
    const now = new Date();
    const past = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
    const yyyy = past.getFullYear();
    const mm = String(past.getMonth() + 1).padStart(2, "0");
    const dd = String(past.getDate()).padStart(2, "0");
    const start = `${yyyy}-${mm}-${dd}`;
    setDraftFromDate(start);
    setDraftToDate(today);
    setAppliedFromDate(start);
    setAppliedToDate(today);
  };

  return (
    <div className={styles.pageContainer}>
      <PageSeo title="Financial Summary" />
      <div className="page-header">
        <div>
          <h2>Financial Summary</h2>
          <p className="subtitle">
            Live income, overdue rent balances, and expense category analytics across your portfolio
            {isFetching && !isPending ? " · Refreshing..." : ""}
          </p>
        </div>
        <button type="button" className="btn btn-outline" onClick={refetch}>
          Refresh
        </button>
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

      <div className="card" style={{ marginBottom: "1.25rem" }}>
        <form className="toolbar" style={{ marginBottom: "0.75rem" }} onSubmit={handleApplyRange}>
          <label htmlFor="fin-from" className="toolbar-date-field">
            From Date
            <input
              id="fin-from"
              type="date"
              aria-label="From date"
              value={draftFromDate}
              onChange={(e) => setDraftFromDate(e.target.value)}
            />
          </label>
          <label htmlFor="fin-to" className="toolbar-date-field">
            To Date
            <input
              id="fin-to"
              type="date"
              aria-label="To date"
              value={draftToDate}
              onChange={(e) => setDraftToDate(e.target.value)}
            />
          </label>
          <button type="submit" className="btn btn-primary">
            Apply Range
          </button>
          {(draftFromDate || draftToDate) && (
            <button type="button" className="btn btn-outline" onClick={() => applyPreset("all")}>
              Clear Range
            </button>
          )}
        </form>

        <div className="action-row">
          <span className="field-hint">Quick presets:</span>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => applyPreset("all")}
          >
            All Time
          </button>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => applyPreset("month")}
          >
            This Month
          </button>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => applyPreset("90days")}
          >
            Last 90 Days
          </button>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => applyPreset("year")}
          >
            This Year
          </button>
        </div>
      </div>

      {isPending && !summary ? (
        <>
          <div className="kpi-grid">
            <StatCardSkeleton count={4} />
          </div>
          <div className="grid-two">
            <div className="card">
              <ChartSkeleton label="Calculating portfolio financial summary..." />
            </div>
            <div className="card">
              <ChartSkeleton label="Loading category breakdown..." />
            </div>
          </div>
        </>
      ) : isError && !summary ? (
        <ErrorState
          error={error}
          fallbackMessage="Failed to load financial summary."
          onRetry={refetch}
        />
      ) : !summary ? (
        <EmptyState
          title="No financial summary available"
          description="No transactions recorded for this date range."
        />
      ) : (
        <>
          <div className="kpi-grid">
            <div className="kpi-card">
              <div className="kpi-label">Total Rent Collected</div>
              <div className="kpi-value" style={{ color: "var(--badge-green-text)" }}>
                {summary.totalRentCollected.toLocaleString()} EGP
              </div>
              <div className="field-hint" style={{ marginTop: "0.35rem" }}>
                <Link to={ROUTES.LANDLORD.PAYMENTS}>View rent payments →</Link>
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-label">Overdue Balance</div>
              <div
                className="kpi-value"
                style={{
                  color: summary.totalOverdueBalance > 0 ? "var(--badge-amber-text)" : undefined,
                }}
              >
                {summary.totalOverdueBalance.toLocaleString()} EGP
              </div>
              <div className="field-hint" style={{ marginTop: "0.35rem" }}>
                <Link to={ROUTES.LANDLORD.OVERDUE}>View overdue balances →</Link>
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-label">Total Expenses ({summary.expenseCount})</div>
              <div className="kpi-value" style={{ color: "var(--badge-red-text)" }}>
                {summary.totalExpenses.toLocaleString()} EGP
              </div>
              <div className="field-hint" style={{ marginTop: "0.35rem" }}>
                <Link to={ROUTES.LANDLORD.EXPENSES}>Manage expenses →</Link>
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-label">Net Income (Collected − Expenses)</div>
              <div
                className="kpi-value"
                style={{
                  color:
                    summary.netIncome >= 0 ? "var(--badge-green-text)" : "var(--badge-red-text)",
                }}
              >
                {summary.netIncome.toLocaleString()} EGP
              </div>
              <div className="field-hint" style={{ marginTop: "0.35rem" }}>
                {summary.fromDate || summary.toDate
                  ? `${summary.fromDate || "Start"} to ${summary.toDate || "Today"}`
                  : "All-time portfolio total"}
              </div>
            </div>
          </div>

          <div className="grid-two">
            <div className="card">
              <h3 style={{ marginBottom: "1rem" }}>Expense Distribution by Category</h3>
              <ExpenseCategoryPieChart
                breakdown={summary.categoryBreakdown}
                totalExpenses={summary.totalExpenses}
              />
            </div>

            <div className="card">
              <h3 style={{ marginBottom: "1rem" }}>Category Breakdown Statistics</h3>
              {summary.categoryBreakdown.length === 0 ? (
                <EmptyState
                  title="No expense categories"
                  description="No expense categories recorded for this period."
                />
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Category</th>
                        <th>Count</th>
                        <th>Total</th>
                        <th>Avg</th>
                        <th>Min / Max</th>
                        <th>Share</th>
                      </tr>
                    </thead>
                    <tbody>
                      {summary.categoryBreakdown.map((row) => (
                        <tr key={row.category}>
                          <td>
                            <StatusBadge status={row.category} />
                          </td>
                          <td>{row.count}</td>
                          <td>
                            <strong>{row.totalAmount.toLocaleString()} EGP</strong>
                          </td>
                          <td>{row.averageAmount.toLocaleString()} EGP</td>
                          <td>
                            <span className="field-hint">
                              {row.minAmount.toLocaleString()} – {row.maxAmount.toLocaleString()}{" "}
                              EGP
                            </span>
                          </td>
                          <td>{row.sharePercent}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
