import React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ChartCard } from "../../../../components/card/ChartCard";
import { CHART_SERIES_COLORS } from "../../../../constants/chartColors";
import type { ManagerialEndpointKey } from "../../../../services/apis/admin/ReportAPIs";
import type {
  M10LeasingFunnelReport,
  M6MaintenanceKpisReport,
  M7MarketplaceKpisReport,
  M8GovernanceKpisReport,
  M9LandlordNetBenchmarkReport,
} from "../../../../types/dtos/ReportDtos";
import { formatCurrency, formatPercentage } from "../../../../utils/Formatter";
import styles from "../AdminManagerialReportsPage.module.css";

interface Props {
  m6?: M6MaintenanceKpisReport;
  m7?: M7MarketplaceKpisReport;
  m8?: M8GovernanceKpisReport;
  m9?: M9LandlordNetBenchmarkReport;
  m10?: M10LeasingFunnelReport;
  loading: boolean;
  isFetching: boolean;
  renderExportBtn: (key: ManagerialEndpointKey) => React.ReactNode;
}

function formatNumberTooltip(value: unknown, isCurrency = false): string {
  const num = typeof value === "number" ? value : Number(value ?? 0);
  if (!Number.isFinite(num)) return String(value ?? "");
  return isCurrency ? formatCurrency(num) : num.toLocaleString();
}

export const ManagerialPartBCharts: React.FC<Props> = ({
  m6,
  m7,
  m8,
  m9,
  m10,
  loading,
  isFetching,
  renderExportBtn,
}) => {
  return (
    <>
      <ChartCard
        title="M6 · Maintenance Operations & Cost KPIs"
        subtitle="Volume by status/district, resolution SLA days, and actual vs. Landlord expenses"
        actions={renderExportBtn("maintenance-kpis")}
        loading={loading}
        isFetching={isFetching}
        isEmpty={!m6 || m6.totalRequests === 0}
        kpis={
          m6
            ? [
                { label: "Requests", value: m6.totalRequests },
                {
                  label: "Avg / Max Days",
                  value: `${m6.avgResolutionDays} / ${m6.maxResolutionDays}`,
                },
                { label: "Avg Cost", value: formatCurrency(m6.avgActualCost) },
                { label: "Recorded Expenses", value: formatCurrency(m6.totalRecordedExpenses) },
              ]
            : undefined
        }
      >
        {m6 && (
          <ResponsiveContainer width="100%" height={270}>
            <BarChart data={m6.byDistrict}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
              <XAxis dataKey="district" />
              <YAxis />
              <Tooltip formatter={(val) => formatNumberTooltip(val, true)} />
              <Legend />
              <Bar
                dataKey="totalCost"
                name="Total Actual Cost (EGP)"
                fill="var(--chart-4)"
                radius={[4, 4, 0, 0]}
              />
              <Bar
                dataKey="avgCost"
                name="Avg Actual Cost (EGP)"
                fill="var(--chart-3)"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        )}
      </ChartCard>

      <ChartCard
        title="M7 · Service Marketplace Spend KPIs"
        subtitle="Order totals (Min / Max / Avg) and spend share by Service Package category"
        actions={renderExportBtn("marketplace-kpis")}
        loading={loading}
        isFetching={isFetching}
        isEmpty={!m7 || m7.categories.length === 0}
        kpis={
          m7
            ? [
                { label: "Orders", value: `${m7.totalOrders} (${m7.completedOrders} done)` },
                { label: "Total Value", value: formatCurrency(m7.totalOrderValue) },
                { label: "Avg Order", value: formatCurrency(m7.avgOrderTotal) },
                {
                  label: "Min / Max",
                  value: `${formatCurrency(m7.minOrderTotal)} / ${formatCurrency(m7.maxOrderTotal)}`,
                },
              ]
            : undefined
        }
      >
        {m7 && (
          <ResponsiveContainer width="100%" height={270}>
            <PieChart>
              <Pie
                data={m7.categories}
                dataKey="totalSpend"
                nameKey="category"
                cx="50%"
                cy="50%"
                outerRadius={95}
                label
              >
                {m7.categories.map((entry, idx) => (
                  <Cell
                    key={entry.category}
                    fill={CHART_SERIES_COLORS[idx % CHART_SERIES_COLORS.length]}
                  />
                ))}
              </Pie>
              <Tooltip formatter={(val) => formatNumberTooltip(val, true)} />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        )}
      </ChartCard>

      <ChartCard
        title="M8 · Governance, Complaints & Penalties KPIs"
        subtitle="Complaints turnaround, Direct vs. Complaint penalties & active Ban metrics"
        actions={renderExportBtn("governance-kpis")}
        loading={loading}
        isFetching={isFetching}
        isEmpty={
          !m8 ||
          (m8.totalComplaints === 0 &&
            m8.totalFinancialPenaltiesCount === 0 &&
            m8.totalBansIssued === 0 &&
            m8.activeBansCount === 0)
        }
        kpis={
          m8
            ? [
                { label: "Complaints", value: m8.totalComplaints },
                { label: "Avg Resolution", value: `${m8.avgComplaintResolutionHours} hrs` },
                {
                  label: "Penalties Total",
                  value: formatCurrency(m8.totalFinancialPenaltiesAmount),
                },
                {
                  label: "Active / Perm Bans",
                  value: `${m8.activeBansCount} / ${m8.permanentBansCount}`,
                },
              ]
            : undefined
        }
      >
        {m8 &&
          (m8.complaintsByStatus.length === 0 ? (
            <p
              className="field-hint"
              style={{ textAlign: "center", padding: "3rem 1rem", margin: 0 }}
            >
              No complaints recorded in this date range.
            </p>
          ) : (
            <ResponsiveContainer width="100%" height={270}>
              <BarChart data={m8.complaintsByStatus}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                <XAxis dataKey="label" />
                <YAxis />
                <Tooltip formatter={(val) => formatNumberTooltip(val)} />
                <Legend />
                <Bar
                  dataKey="count"
                  name="Complaints"
                  fill="var(--chart-5)"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          ))}
      </ChartCard>

      <ChartCard
        title="M10 · Leasing Conversion Funnel"
        subtitle="Viewings completion/no-show %, Application approval %, and Lease duration & deposit stats"
        actions={renderExportBtn("leasing-funnel")}
        loading={loading}
        isFetching={isFetching}
        isEmpty={
          !m10 || (m10.totalViewings === 0 && m10.totalApplications === 0 && m10.totalLeases === 0)
        }
        kpis={
          m10
            ? [
                {
                  label: "Viewing Completion",
                  value: formatPercentage(m10.viewingCompletionRatePercent),
                },
                {
                  label: "App Approval",
                  value: formatPercentage(m10.applicationApprovalRatePercent),
                },
                { label: "Avg Duration", value: `${m10.avgLeaseDurationDays} days` },
                { label: "Avg Deposit", value: formatCurrency(m10.avgSecurityDeposit) },
              ]
            : undefined
        }
      >
        {m10 && (
          <ResponsiveContainer width="100%" height={270}>
            <BarChart data={m10.funnelStages}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
              <XAxis dataKey="stage" />
              <YAxis />
              <Tooltip
                formatter={(val, _name, item) => {
                  const pct = (item?.payload as { conversionPercent?: number } | undefined)
                    ?.conversionPercent;
                  const base = formatNumberTooltip(val);
                  return typeof pct === "number"
                    ? `${base} (${formatPercentage(pct)} step conversion)`
                    : base;
                }}
              />
              <Legend />
              <Bar dataKey="count" name="Volume" fill="var(--chart-6)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </ChartCard>

      <div className={styles.fullSpan}>
        <ChartCard
          title="M9 · Landlord Net Income & Expense Benchmark"
          subtitle="Landlord-only Rent Collected vs. Expenses (Maintenance, Service Order, Penalty, Other) & Net Income"
          actions={renderExportBtn("landlord-net-benchmark")}
          loading={loading}
          isFetching={isFetching}
          isEmpty={!m9 || (m9.landlords.length === 0 && m9.expensesByCategory.length === 0)}
          kpis={
            m9
              ? [
                  { label: "Total Rent", value: formatCurrency(m9.totalRentCollected) },
                  { label: "Total Expenses", value: formatCurrency(m9.totalExpenses) },
                  { label: "Avg Net Income", value: formatCurrency(m9.avgLandlordNetIncome) },
                  {
                    label: "Min / Max Net",
                    value: `${formatCurrency(m9.minLandlordNetIncome)} / ${formatCurrency(m9.maxLandlordNetIncome)}`,
                  },
                ]
              : undefined
          }
          footer={
            m9 &&
            m9.landlords.length > 0 && (
              <div className={styles.miniTableWrap}>
                <table>
                  <thead>
                    <tr>
                      <th>Landlord</th>
                      <th>Properties</th>
                      <th>Rent Collected</th>
                      <th>Total Expenses</th>
                      <th>Net Income</th>
                    </tr>
                  </thead>
                  <tbody>
                    {m9.landlords.slice(0, 10).map((item, idx) => (
                      <tr key={`${item.landlordName}-${idx}`}>
                        <td>
                          <strong>{item.landlordName}</strong>
                        </td>
                        <td>{item.propertyCount}</td>
                        <td>{formatCurrency(item.rentCollected)}</td>
                        <td>{formatCurrency(item.totalExpenses)}</td>
                        <td>
                          <strong>{formatCurrency(item.netIncome)}</strong>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          }
        >
          {m9 && (
            <ResponsiveContainer width="100%" height={280}>
              <ComposedChart data={m9.landlords.slice(0, 10)}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                <XAxis dataKey="landlordName" />
                <YAxis />
                <Tooltip formatter={(val) => formatNumberTooltip(val, true)} />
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
                  dataKey="netIncome"
                  name="Net Income"
                  stroke="var(--chart-1)"
                  strokeWidth={2.5}
                />
              </ComposedChart>
            </ResponsiveContainer>
          )}
        </ChartCard>
      </div>
    </>
  );
};
