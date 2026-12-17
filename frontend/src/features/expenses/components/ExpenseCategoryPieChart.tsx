import React from "react";
import type { ExpenseCategoryBreakdown } from "../types";

interface Props {
  breakdown: ExpenseCategoryBreakdown[];
  totalExpenses: number;
}

const CATEGORY_COLORS: Record<string, string> = {
  Maintenance: "#f59e0b",
  "Service Order": "#3b82f6",
  Penalty: "#ef4444",
  Other: "#10b981",
};

function getColor(category: string, index: number): string {
  if (CATEGORY_COLORS[category]) return CATEGORY_COLORS[category];
  const fallback = ["#6366f1", "#ec4899", "#14b8a6", "#8b5cf6"];
  return fallback[index % fallback.length];
}

export const ExpenseCategoryPieChart: React.FC<Props> = ({ breakdown, totalExpenses }) => {
  const positiveItems = breakdown.filter((item) => item.totalAmount > 0);
  const sum = positiveItems.reduce((acc, item) => acc + item.totalAmount, 0);

  if (positiveItems.length === 0 || sum <= 0) {
    return (
      <div className="chart-empty-state">
        <p className="subtitle" style={{ margin: 0 }}>
          No expenses recorded for the selected period.
        </p>
      </div>
    );
  }

  const radius = 72;
  const circumference = 2 * Math.PI * radius;
  let cumulativeOffset = 0;

  return (
    <div className="donut-chart-wrap">
      <div className="donut-svg-box">
        <svg viewBox="0 0 200 200" width="200" height="200" role="img" aria-label="Expense breakdown by category">
          <g transform="rotate(-90 100 100)">
            {positiveItems.map((item, idx) => {
              const fraction = item.totalAmount / sum;
              const dash = fraction * circumference;
              const strokeDasharray = `${dash} ${circumference - dash}`;
              const strokeDashoffset = -cumulativeOffset;
              cumulativeOffset += dash;

              return (
                <circle
                  key={item.category}
                  cx="100"
                  cy="100"
                  r={radius}
                  fill="transparent"
                  stroke={getColor(item.category, idx)}
                  strokeWidth="30"
                  strokeDasharray={strokeDasharray}
                  strokeDashoffset={strokeDashoffset}
                />
              );
            })}
          </g>
        </svg>
        <div className="donut-center-label">
          <span className="field-hint">Total Expenses</span>
          <strong>{totalExpenses.toLocaleString()} EGP</strong>
        </div>
      </div>

      <div className="donut-legend">
        {positiveItems.map((item, idx) => (
          <div key={item.category} className="donut-legend-row">
            <span
              className="donut-swatch"
              style={{ backgroundColor: getColor(item.category, idx) }}
              aria-hidden="true"
            />
            <div className="donut-legend-text">
              <strong>{item.category}</strong>
              <span className="field-hint">
                {item.count} {item.count === 1 ? "entry" : "entries"} · {item.sharePercent}%
              </span>
            </div>
            <strong>{item.totalAmount.toLocaleString()} EGP</strong>
          </div>
        ))}
      </div>
    </div>
  );
};
