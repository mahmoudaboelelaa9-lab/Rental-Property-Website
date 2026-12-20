import React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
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
  M1PlatformOverviewReport,
  M2RevenueCollectionReport,
  M3DistrictPricingReport,
  M4DistrictOccupancyReport,
  M5RatingsBenchmarkReport,
} from "../../../../types/dtos/ReportDtos";
import { formatCurrency, formatPercentage } from "../../../../utils/Formatter";
import styles from "../AdminManagerialReportsPage.module.css";

interface Props {
  m1?: M1PlatformOverviewReport;
  m2?: M2RevenueCollectionReport;
  m3?: M3DistrictPricingReport;
  m4?: M4DistrictOccupancyReport;
  m5?: M5RatingsBenchmarkReport;
  loading: boolean;
  isFetching: boolean;
  renderExportBtn: (key: ManagerialEndpointKey) => React.ReactNode;
}

function formatNumberTooltip(value: unknown, isCurrency = false): string {
  const num = typeof value === "number" ? value : Number(value ?? 0);
  if (!Number.isFinite(num)) return String(value ?? "");
  return isCurrency ? formatCurrency(num) : num.toLocaleString();
}

export const ManagerialPartACharts: React.FC<Props> = ({
  m1,
  m2,
  m3,
  m4,
  m5,
  loading,
  isFetching,
  renderExportBtn,
}) => {
  return (
    <>
      <ChartCard
        title="M1 · Platform Overview"
        subtitle="Users by role, property inventory breakdown, and active leases (Current snapshot)"
        actions={renderExportBtn("platform-overview")}
        loading={loading}
        isFetching={isFetching}
        isEmpty={!m1 || m1.totalProperties === 0}
        kpis={
          m1
            ? [
                { label: "Users", value: m1.totalUsers },
                {
                  label: "Tenants / Landlords",
                  value: `${m1.tenantsCount} / ${m1.landlordsCount}`,
                },
                { label: "Properties", value: m1.totalProperties },
                { label: "Active Leases", value: m1.activeLeasesCount },
              ]
            : undefined
        }
      >
        {m1 && (
          <ResponsiveContainer width="100%" height={270}>
            <PieChart>
              <Pie
                data={m1.propertiesByStatus}
                dataKey="count"
                nameKey="label"
                cx="50%"
                cy="50%"
                innerRadius={58}
                outerRadius={95}
                paddingAngle={3}
              >
                {m1.propertiesByStatus.map((entry, idx) => (
                  <Cell
                    key={entry.label}
                    fill={CHART_SERIES_COLORS[idx % CHART_SERIES_COLORS.length]}
                  />
                ))}
              </Pie>
              <Tooltip formatter={(val) => formatNumberTooltip(val)} />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        )}
      </ChartCard>

      <ChartCard
        title="M2 · Revenue & Rent Collection"
        subtitle="Completed rent payments (Min / Max / Avg / Total), collection rate & monthly trend"
        actions={renderExportBtn("revenue-collection")}
        loading={loading}
        isFetching={isFetching}
        isEmpty={!m2 || (m2.monthlyTrend.length === 0 && m2.completedPaymentsCount === 0)}
        kpis={
          m2
            ? [
                { label: "Collected", value: formatCurrency(m2.totalCollected) },
                {
                  label: "Avg / Min / Max",
                  value: `${formatCurrency(m2.averagePayment)} / ${formatCurrency(m2.minPayment)} / ${formatCurrency(m2.maxPayment)}`,
                },
                { label: "Rate", value: formatPercentage(m2.collectionRatePercent) },
                { label: "Overdue", value: formatCurrency(m2.totalOverdueBalance) },
              ]
            : undefined
        }
      >
        {m2 && (
          <ResponsiveContainer width="100%" height={270}>
            <ComposedChart data={m2.monthlyTrend}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
              <XAxis dataKey="yearMonth" />
              <YAxis />
              <Tooltip formatter={(val) => formatNumberTooltip(val, true)} />
              <Legend />
              <Bar
                dataKey="billedAmount"
                name="Billed"
                fill="var(--chart-8)"
                radius={[4, 4, 0, 0]}
              />
              <Bar
                dataKey="collectedAmount"
                name="Collected"
                fill="var(--chart-2)"
                radius={[4, 4, 0, 0]}
              />
            </ComposedChart>
          </ResponsiveContainer>
        )}
      </ChartCard>

      <ChartCard
        title="M3 · District Pricing Benchmark"
        subtitle="Min, Avg, and Max monthly rent grouped by District (Current snapshot)"
        actions={renderExportBtn("district-pricing")}
        loading={loading}
        isFetching={isFetching}
        isEmpty={!m3 || m3.districts.length === 0}
        kpis={
          m3
            ? [
                { label: "Districts", value: m3.districts.length },
                { label: "Platform Avg", value: formatCurrency(m3.platformAvgRent) },
                {
                  label: "Min / Max",
                  value: `${formatCurrency(m3.platformMinRent)} / ${formatCurrency(m3.platformMaxRent)}`,
                },
                { label: "Avg Size", value: `${m3.platformAvgSize} m²` },
              ]
            : undefined
        }
      >
        {m3 && (
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={m3.districts}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
              <XAxis dataKey="district" />
              <YAxis />
              <Tooltip formatter={(val) => formatNumberTooltip(val, true)} />
              <Legend />
              <Bar dataKey="minRent" name="Min Rent" fill="var(--chart-6)" radius={[4, 4, 0, 0]} />
              <Bar dataKey="avgRent" name="Avg Rent" fill="var(--chart-1)" radius={[4, 4, 0, 0]} />
              <Bar dataKey="maxRent" name="Max Rent" fill="var(--chart-5)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </ChartCard>

      <ChartCard
        title="M4 · District Occupancy & Availability"
        subtitle="Rented vs. Available units and occupancy % per District (Current snapshot)"
        actions={renderExportBtn("district-occupancy")}
        loading={loading}
        isFetching={isFetching}
        isEmpty={!m4 || m4.districts.length === 0}
        kpis={
          m4
            ? [
                { label: "Occupancy", value: formatPercentage(m4.platformOccupancyRatePercent) },
                { label: "Rented", value: m4.totalRented },
                { label: "Available", value: m4.totalAvailable },
                { label: "Total Units", value: m4.totalProperties },
              ]
            : undefined
        }
      >
        {m4 && (
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={m4.districts} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
              <XAxis type="number" />
              <YAxis type="category" dataKey="district" width={110} />
              <Tooltip formatter={(val) => formatNumberTooltip(val)} />
              <Legend />
              <Bar dataKey="rentedCount" name="Rented" stackId="a" fill="var(--chart-1)" />
              <Bar dataKey="availableCount" name="Available" stackId="a" fill="var(--chart-2)" />
              <Bar
                dataKey="underMaintenanceCount"
                name="Maintenance"
                stackId="a"
                fill="var(--chart-3)"
              />
              <Bar
                dataKey="pendingApprovalCount"
                name="Pending Approval"
                stackId="a"
                fill="var(--chart-4)"
              />
              <Bar
                dataKey="inactiveCount"
                name="Inactive"
                stackId="a"
                fill="var(--chart-5)"
              />
            </BarChart>
          </ResponsiveContainer>
        )}
      </ChartCard>

      <div className={styles.fullSpan}>
        <ChartCard
          title="M5 · Three-Way Ratings Benchmark (Properties, Landlords & Tenants)"
          subtitle="Aggregated across verified property, landlord, and tenant reviews (Current snapshot)"
          actions={renderExportBtn("ratings-benchmark")}
          loading={loading}
          isFetching={isFetching}
          isEmpty={
            !m5 ||
            (m5.propertiesStats.ratedCount === 0 &&
              m5.landlordsStats.ratedCount === 0 &&
              m5.tenantsStats.ratedCount === 0)
          }
          kpis={
            m5
              ? [
                  {
                    label: "Properties Avg (Min–Max)",
                    value: `${m5.propertiesStats.avgRating.toFixed(2)} (${m5.propertiesStats.minRating.toFixed(1)}–${m5.propertiesStats.maxRating.toFixed(1)})`,
                  },
                  {
                    label: "Landlords Avg (Min–Max)",
                    value: `${m5.landlordsStats.avgRating.toFixed(2)} (${m5.landlordsStats.minRating.toFixed(1)}–${m5.landlordsStats.maxRating.toFixed(1)})`,
                  },
                  {
                    label: "Tenants Avg (Min–Max)",
                    value: `${m5.tenantsStats.avgRating.toFixed(2)} (${m5.tenantsStats.minRating.toFixed(1)}–${m5.tenantsStats.maxRating.toFixed(1)})`,
                  },
                ]
              : undefined
          }
          footer={
            m5 && (
              <div className={styles.splitGrid}>
                <div className={styles.subBox}>
                  <h4>Top Properties</h4>
                  {m5.topProperties.length === 0 ? (
                    <span className={styles.rankMeta}>No property ratings yet</span>
                  ) : (
                    <ul className={styles.rankList}>
                      {m5.topProperties.map((item, idx) => (
                        <li
                          key={`${item.name}-${item.subtitle ?? ""}-${idx}`}
                          className={styles.rankItem}
                        >
                          <span>
                            {item.name} <span className={styles.rankMeta}>({item.subtitle})</span>
                          </span>
                          <strong>
                            ★ {item.avgRating.toFixed(2)} ({item.reviewCount})
                          </strong>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div className={styles.subBox}>
                  <h4>Top Landlords</h4>
                  {m5.topLandlords.length === 0 ? (
                    <span className={styles.rankMeta}>No landlord ratings yet</span>
                  ) : (
                    <ul className={styles.rankList}>
                      {m5.topLandlords.map((item, idx) => (
                        <li key={`${item.name}-${idx}`} className={styles.rankItem}>
                          <span>{item.name}</span>
                          <strong>
                            ★ {item.avgRating.toFixed(2)} ({item.reviewCount})
                          </strong>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div className={styles.subBox}>
                  <h4>Top Tenants</h4>
                  {m5.topTenants.length === 0 ? (
                    <span className={styles.rankMeta}>No tenant ratings yet</span>
                  ) : (
                    <ul className={styles.rankList}>
                      {m5.topTenants.map((item, idx) => (
                        <li key={`${item.name}-${idx}`} className={styles.rankItem}>
                          <span>{item.name}</span>
                          <strong>
                            ★ {item.avgRating.toFixed(2)} ({item.reviewCount})
                          </strong>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )
          }
        >
          {m5 && (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={[m5.propertiesStats, m5.landlordsStats, m5.tenantsStats]}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                <XAxis dataKey="entityType" />
                <YAxis domain={[0, 5]} />
                <Tooltip formatter={(val) => formatNumberTooltip(val)} />
                <Legend />
                <Bar
                  dataKey="minRating"
                  name="Min Rating"
                  fill="var(--chart-3)"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="avgRating"
                  name="Avg Rating"
                  fill="var(--chart-1)"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="maxRating"
                  name="Max Rating"
                  fill="var(--chart-2)"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>
      </div>
    </>
  );
};