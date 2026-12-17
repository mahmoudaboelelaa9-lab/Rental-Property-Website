import React, { useEffect, useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { extractErrorMessage } from "../../../api/axiosClient";
import { StatusBadge } from "../../../components/StatusBadge";
import { getLocalTodayStr } from "../../../utils/validation";
import { expensesApi } from "../api";
import { ExpenseCategoryPieChart } from "../components/ExpenseCategoryPieChart";
import type { LandlordFinancialSummary } from "../types";

export const LandlordFinancialSummaryPage: React.FC = () => {
  const [summary, setSummary] = useState<LandlordFinancialSummary | null>(null);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchSummary = async (from?: string, to?: string) => {
    const f = from !== undefined ? from : fromDate;
    const t = to !== undefined ? to : toDate;

    if (f && t && f > t) {
      setError("Start date cannot be after end date.");
      return;
    }

    setLoading(true);
    setError("");
    try {
      const data = await expensesApi.getFinancialSummary({
        from: f || undefined,
        to: t || undefined,
      });
      setSummary(data);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load financial summary."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSummary();
  }, []);

  const applyPreset = (preset: "all" | "month" | "90days" | "year") => {
    const today = getLocalTodayStr();
    if (preset === "all") {
      setFromDate("");
      setToDate("");
      fetchSummary("", "");
      return;
    }
    if (preset === "month") {
      const start = `${today.slice(0, 7)}-01`;
      setFromDate(start);
      setToDate(today);
      fetchSummary(start, today);
      return;
    }
    if (preset === "year") {
      const start = `${today.slice(0, 4)}-01-01`;
      setFromDate(start);
      setToDate(today);
      fetchSummary(start, today);
      return;
    }
    const now = new Date();
    const past = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
    const yyyy = past.getFullYear();
    const mm = String(past.getMonth() + 1).padStart(2, "0");
    const dd = String(past.getDate()).padStart(2, "0");
    const start = `${yyyy}-${mm}-${dd}`;
    setFromDate(start);
    setToDate(today);
    fetchSummary(start, today);
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h2>Financial Summary</h2>
          <p className="subtitle">
            Live income, overdue rent balances, and expense category analytics across your portfolio
          </p>
        </div>
        <button type="button" className="btn btn-outline" onClick={() => fetchSummary()}>
          Refresh
        </button>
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

      <div className="card" style={{ marginBottom: "1.25rem" }}>
        <form
          className="toolbar"
          style={{ marginBottom: "0.75rem" }}
          onSubmit={(e) => {
            e.preventDefault();
            fetchSummary();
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
            Apply Range
          </button>
          {(fromDate || toDate) && (
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => applyPreset("all")}
            >
              Clear Range
            </button>
          )}
        </form>

        <div className="action-row">
          <span className="field-hint">Quick presets:</span>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => applyPreset("all")}>
            All Time
          </button>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => applyPreset("month")}>
            This Month
          </button>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => applyPreset("90days")}>
            Last 90 Days
          </button>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => applyPreset("year")}>
            This Year
          </button>
        </div>
      </div>

      {loading || !summary ? (
        <div className="card">
          <p>Calculating portfolio financial summary...</p>
        </div>
      ) : (
        <>
          <div className="kpi-grid">
            <div className="kpi-card">
              <div className="kpi-label">Total Rent Collected</div>
              <div className="kpi-value" style={{ color: "var(--badge-green-text)" }}>
                {summary.totalRentCollected.toLocaleString()} EGP
              </div>
              <div className="field-hint" style={{ marginTop: "0.35rem" }}>
                <Link to="/landlord/payments">View rent payments →</Link>
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-label">Overdue Balance</div>
              <div
                className="kpi-value"
                style={{
                  color:
                    summary.totalOverdueBalance > 0
                      ? "var(--badge-amber-text)"
                      : undefined,
                }}
              >
                {summary.totalOverdueBalance.toLocaleString()} EGP
              </div>
              <div className="field-hint" style={{ marginTop: "0.35rem" }}>
                <Link to="/landlord/overdue">View overdue balances →</Link>
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-label">Total Expenses ({summary.expenseCount})</div>
              <div className="kpi-value" style={{ color: "var(--badge-red-text)" }}>
                {summary.totalExpenses.toLocaleString()} EGP
              </div>
              <div className="field-hint" style={{ marginTop: "0.35rem" }}>
                <Link to="/landlord/expenses">Manage expenses →</Link>
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-label">Net Income (Collected − Expenses)</div>
              <div
                className="kpi-value"
                style={{
                  color:
                    summary.netIncome >= 0
                      ? "var(--badge-green-text)"
                      : "var(--badge-red-text)",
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
                <p className="subtitle" style={{ margin: 0 }}>
                  No expense categories recorded for this period.
                </p>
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
                              {row.minAmount.toLocaleString()} – {row.maxAmount.toLocaleString()} EGP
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
