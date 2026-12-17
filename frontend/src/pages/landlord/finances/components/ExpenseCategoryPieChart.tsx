import React from "react";
import { getExpenseCategoryColor } from "../../../../constants/chartColors";
import type { ExpenseCategoryBreakdown } from "../../../../types/dtos/ExpenseDtos";

interface Props {
  breakdown: ExpenseCategoryBreakdown[];
  totalExpenses: number;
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
  const slices = positiveItems.reduce<
    Array<{
      category: string;
      color: string;
      strokeDasharray: string;
      strokeDashoffset: number;
    }>
  >((acc, item, idx) => {
    const prevDashSum = acc.reduce(
      (total, _slice, i) => total + (positiveItems[i].totalAmount / sum) * circumference,
      0
    );
    const dash = (item.totalAmount / sum) * circumference;
    acc.push({
      category: item.category,
      color: getExpenseCategoryColor(item.category, idx),
      strokeDasharray: `${dash} ${circumference - dash}`,
      strokeDashoffset: -prevDashSum,
    });
    return acc;
  }, []);

  return (
    <div className="donut-chart-wrap">
      <div className="donut-svg-box">
        <svg
          viewBox="0 0 200 200"
          width="200"
          height="200"
          role="img"
          aria-label="Expense breakdown by category"
        >
          <g transform="rotate(-90 100 100)">
            {slices.map((slice) => (
              <circle
                key={slice.category}
                cx="100"
                cy="100"
                r={radius}
                fill="transparent"
                stroke={slice.color}
                strokeWidth="30"
                strokeDasharray={slice.strokeDasharray}
                strokeDashoffset={slice.strokeDashoffset}
              />
            ))}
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
              style={{ backgroundColor: getExpenseCategoryColor(item.category, idx) }}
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
