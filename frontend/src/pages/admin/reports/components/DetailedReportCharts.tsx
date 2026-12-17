import React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ChartCard } from "../../../../components/card/ChartCard";
import type {
  D1DistrictInvoicesReport,
  D3MaintenanceAuditReport,
  D4GovernanceLedgerReport,
} from "../../../../types/dtos/ReportDtos";
import { formatCurrency } from "../../../../utils/Formatter";
import type { DetailedTab } from "../hooks/useDetailedReports";

interface Props {
  activeTab: DetailedTab;
  d1Data: D1DistrictInvoicesReport | null;
  d1Loading: boolean;
  d1Fetching: boolean;
  d3Data: D3MaintenanceAuditReport | null;
  d3Loading: boolean;
  d3Fetching: boolean;
  d4Data: D4GovernanceLedgerReport | null;
  d4Loading: boolean;
  d4Fetching: boolean;
}

function formatChartValue(value: unknown, isCurrency = false): string {
  const num = typeof value === "number" ? value : Number(value ?? 0);
  if (!Number.isFinite(num)) return String(value ?? "");
  return isCurrency ? formatCurrency(num) : num.toLocaleString();
}

export const DetailedReportCharts: React.FC<Props> = ({
  activeTab,
  d1Data,
  d1Loading,
  d1Fetching,
  d3Data,
  d3Loading,
  d3Fetching,
  d4Data,
  d4Loading,
  d4Fetching,
}) => {
  if (activeTab === "d1") {
    return (
      <ChartCard
        title="District Billing vs. Collections Chart (D1)"
        subtitle="Billed Total, Paid Total, and Balance Due per District"
        loading={d1Loading}
        isFetching={d1Fetching}
        isEmpty={!d1Data || d1Data.districtChartSeries.length === 0}
      >
        {d1Data && (
          <ResponsiveContainer width="100%" height={270}>
            <BarChart data={d1Data.districtChartSeries}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
              <XAxis dataKey="district" />
              <YAxis />
              <Tooltip formatter={(val) => formatChartValue(val, true)} />
              <Legend />
              <Bar
                dataKey="billedTotal"
                name="Billed Total"
                fill="var(--chart-1)"
                radius={[4, 4, 0, 0]}
              />
              <Bar
                dataKey="paidTotal"
                name="Paid Total"
                fill="var(--chart-2)"
                radius={[4, 4, 0, 0]}
              />
              <Bar
                dataKey="balanceDue"
                name="Balance Due"
                fill="var(--chart-3)"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        )}
      </ChartCard>
    );
  }

  if (activeTab === "d3") {
    return (
      <ChartCard
        title="Maintenance Cost & Landlord Expense by Property (D3)"
        subtitle="Comparing Actual Repair Cost vs. Recorded Landlord Expenses"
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
              <Tooltip formatter={(val) => formatChartValue(val, true)} />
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
  }

  return (
    <ChartCard
      title="Governance Actions by Role, Type & Source (D4)"
      subtitle="Direct Admin penalties vs. Complaint-linked penalties & bans"
      loading={d4Loading}
      isFetching={d4Fetching}
      isEmpty={!d4Data || d4Data.sourceBreakdownChart.length === 0}
    >
      {d4Data && (
        <ResponsiveContainer width="100%" height={270}>
          <BarChart data={d4Data.sourceBreakdownChart}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
            <XAxis dataKey="category" />
            <YAxis />
            <Tooltip formatter={(val) => formatChartValue(val)} />
            <Legend />
            <Bar dataKey="directCount" name="Direct" stackId="s" fill="var(--chart-1)" />
            <Bar
              dataKey="complaintCount"
              name="Complaint-Linked"
              stackId="s"
              fill="var(--chart-5)"
            />
          </BarChart>
        </ResponsiveContainer>
      )}
    </ChartCard>
  );
};
