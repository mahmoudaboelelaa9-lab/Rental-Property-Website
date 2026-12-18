import React from "react";
import { StatusBadge } from "../../../../components/StatusBadge";
import type { LandlordExpense } from "../../../../types/dtos/ExpenseDtos";

interface LandlordExpensesTableProps {
  expenses: LandlordExpense[];
  onEdit: (expense: LandlordExpense) => void;
  onDelete: (expense: LandlordExpense) => void;
}

function renderSourceDetail(e: LandlordExpense): string {
  if (e.orderSummary) return `Order: ${e.orderSummary}`;
  if (e.maintenanceSummary) return `Maintenance: ${e.maintenanceSummary}`;
  if (e.penaltyReason) return `Penalty: ${e.penaltyReason}`;
  if (!e.isManual && e.category === "Other") return "Move-out inspection deposit refund (read-only)";
  return e.isManual ? "Manual landlord entry" : "System record";
}

export const LandlordExpensesTable: React.FC<LandlordExpensesTableProps> = ({
  expenses,
  onEdit,
  onDelete,
}) => {
  return (
    <div className="table-wrap">
      <table data-testid="landlord-expenses-table">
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
                      onClick={() => onEdit(exp)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      onClick={() => onDelete(exp)}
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
  );
};
