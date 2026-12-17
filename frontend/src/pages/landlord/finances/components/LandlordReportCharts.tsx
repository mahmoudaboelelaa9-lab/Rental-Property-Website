import React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ChartCard } from "../../../../components/card/ChartCard";
import type {
  D2PropertyStatementReport,
  D3MaintenanceAuditReport,
} from "../../../../types/dtos/ReportDtos";
import { formatCurrency } from "../../../../utils/Formatter";
import type { LandlordTab } from "../hooks/useLandlordReports";

interface Props {
  activeTab: LandlordTab;
  d2Data: D2PropertyStatementReport | null;
  d2Loading: boolean;
  d2Fetching: boolean;
  d3Data: D3MaintenanceAuditReport | null;
  d3Loading: boolean;
  d3Fetching: boolean;
}

function formatMoneyTooltip(value: unknown): string {
  const num = typeof value === "number" ? value : Number(value ?? 0);
  if (!Number.isFinite(num)) return String(value ?? "");
  return formatCurrency(num);
}

export const LandlordReportCharts: React.FC<Props> = ({
  activeTab,
  d2Data,
  d2Loading,
  d2Fetching,
  d3Data,
  d3Loading,
  d3Fetching,
}) => {
  if (activeTab === "d2") {
    return (
      <ChartCard
        title="Monthly Rent vs. Landlord Expenses & Net Cash Flow (D2)"
        subtitle="Strictly scoped to properties you own (powered by sp_Landlord_GetFinancialSummary + Landlord Expenses)"
        loading={d2Loading}
        isFetching={d2Fetching}
        isEmpty={!d2Data || d2Data.monthlyChartSeries.length === 0}
      >
        {d2Data && (
          <ResponsiveContainer width="100%" height={280}>
            <ComposedChart data={d2Data.monthlyChartSeries}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
              <XAxis dataKey="yearMonth" />
              <YAxis />
              <Tooltip formatter={(val) => formatMoneyTooltip(val)} />
              <Legend />
              <Bar
                dataKey="rentCollected"
                name="Rent Collected"
                fill="var(--chart-2)"
                radius={[4, 4, 0, 0]}
              />
              <Bar
                dataKey="totalExpenses"
                name="Expenses"
                fill="var(--chart-4)"
                radius={[4, 4, 0, 0]}
              />
              <Line
                type="monotone"
                dataKey="netCashFlow"
                name="Net Cash Flow"
                stroke="var(--chart-1)"
                strokeWidth={2.5}
              />
            </ComposedChart>
          </ResponsiveContainer>
        )}
      </ChartCard>
    );
  }

  return (
    <ChartCard
      title="Maintenance Repair Cost by Property (D3)"
      subtitle="Actual repair cost vs. recorded Landlord maintenance/order expenses"
      loading={d3Loading}
      isFetching={d3Fetching}
      isEmpty={!d3Data || d3Data.propertyCostChart.length === 0}
    >
      {d3Data && (
        <ResponsiveContainer width="100%" height={270}>
          <BarChart data={d3Data.propertyCostChart}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
            <XAxis dataKey="propertyAddress" />
            <YAxis />
            <Tooltip formatter={(val) => formatMoneyTooltip(val)} />
            <Legend />
            <Bar
              dataKey="totalActualCost"
              name="Actual Cost"
              fill="var(--chart-3)"
              radius={[4, 4, 0, 0]}
            />
            <Bar
              dataKey="totalRecordedExpense"
              name="Recorded Expense"
              fill="var(--chart-4)"
              radius={[4, 4, 0, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
      )}
    </ChartCard>
  );
};
