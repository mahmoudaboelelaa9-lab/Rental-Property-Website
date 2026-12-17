import React, { useState } from "react";
import { Link } from "react-router-dom";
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
import { SubBanner } from "../../../components/banner/SubBanner";
import { ChartCard } from "../../../components/card/ChartCard";
import { StatCard } from "../../../components/card/StatCard";
import { PageSeo } from "../../../components/common/PageSeo";
import { Layout } from "../../../components/layout/Layout";
import { useAuthQuery } from "../../../hooks/useAuthQuery";
import {
  ReportAPIs,
  type ManagerialEndpointKey,
} from "../../../services/apis/admin/ReportAPIs";
import { getErrorMessage } from "../../../utils/ErrorHandling";
import { formatCurrency, formatPercentage } from "../../../utils/Formatter";
import { getLocalTodayStr } from "../../../utils/validation";
import styles from "./AdminManagerialReportsPage.module.css";

const CHART_COLORS = [
  "#2563eb",
  "#10b981",
  "#f59e0b",
  "#ef4444",
  "#8b5cf6",
  "#06b6d4",
  "#ec4899",
];

type SectionScope = "all" | "partA" | "partB";

function formatNumberTooltip(value: unknown, isCurrency = false): string {
  const num = typeof value === "number" ? value : Number(value ?? 0);
  if (!Number.isFinite(num)) return String(value ?? "");
  return isCurrency ? formatCurrency(num) : num.toLocaleString();
}

export const AdminManagerialReportsPage: React.FC = () => {
  const [fromInput, setFromInput] = useState("");
  const [toInput, setToInput] = useState("");
  const [appliedRange, setAppliedRange] = useState<{ from?: string; to?: string }>({});
  const [section, setSection] = useState<SectionScope>("all");
  const [exportingKey, setExportingKey] = useState<ManagerialEndpointKey | null>(null);
  const [exportError, setExportError] = useState("");
  const [filterError, setFilterError] = useState("");

  const { data, loading, error, refetch } = useAuthQuery(
    async (signal) => {
      const [m1, m2, m3, m4, m5, m6, m7, m8, m9, m10] = await Promise.all([
        ReportAPIs.getM1PlatformOverview(signal),
        ReportAPIs.getM2RevenueCollection(appliedRange, signal),
        ReportAPIs.getM3DistrictPricing(signal),
        ReportAPIs.getM4DistrictOccupancy(signal),
        ReportAPIs.getM5RatingsBenchmark(signal),
        ReportAPIs.getM6MaintenanceKpis(appliedRange, signal),
        ReportAPIs.getM7MarketplaceKpis(appliedRange, signal),
        ReportAPIs.getM8GovernanceKpis(appliedRange, signal),
        ReportAPIs.getM9LandlordNetBenchmark(appliedRange, signal),
        ReportAPIs.getM10LeasingFunnel(appliedRange, signal),
      ]);
      return { m1, m2, m3, m4, m5, m6, m7, m8, m9, m10 };
    },
    [appliedRange]
  );

  const applyFilter = (e: React.FormEvent) => {
    e.preventDefault();
    setFilterError("");
    if (fromInput && toInput && fromInput > toInput) {
      setFilterError("From Date cannot be after To Date.");
      return;
    }
    setAppliedRange({
      from: fromInput || undefined,
      to: toInput || undefined,
    });
  };

  const applyPreset = (preset: "all" | "month" | "90d" | "year") => {
    setFilterError("");
    const today = getLocalTodayStr();
    if (preset === "all") {
      setFromInput("");
      setToInput("");
      setAppliedRange({});
      return;
    }
    if (preset === "month") {
      const start = `${today.slice(0, 7)}-01`;
      setFromInput(start);
      setToInput(today);
      setAppliedRange({ from: start, to: today });
      return;
    }
    if (preset === "year") {
      const start = `${today.slice(0, 4)}-01-01`;
      setFromInput(start);
      setToInput(today);
      setAppliedRange({ from: start, to: today });
      return;
    }
    const past = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
    const yyyy = past.getFullYear();
    const mm = String(past.getMonth() + 1).padStart(2, "0");
    const dd = String(past.getDate()).padStart(2, "0");
    const start = `${yyyy}-${mm}-${dd}`;
    setFromInput(start);
    setToInput(today);
    setAppliedRange({ from: start, to: today });
  };

  const handleExport = async (key: ManagerialEndpointKey) => {
    setExportError("");
    setExportingKey(key);
    try {
      await ReportAPIs.exportManagerialCsv(key, appliedRange);
    } catch (err) {
      setExportError(getErrorMessage(err, "Failed to export report CSV."));
    } finally {
      setExportingKey(null);
    }
  };

  const renderExportBtn = (key: ManagerialEndpointKey) => (
    <button
      type="button"
      className="btn btn-outline btn-sm"
      disabled={exportingKey === key || loading}
      onClick={() => void handleExport(key)}
    >
      {exportingKey === key ? "Exporting..." : "Export CSV"}
    </button>
  );

  const showPartA = section === "all" || section === "partA";
  const showPartB = section === "all" || section === "partB";

  const m1 = data?.m1;
  const m2 = data?.m2;
  const m3 = data?.m3;
  const m4 = data?.m4;
  const m5 = data?.m5;
  const m6 = data?.m6;
  const m7 = data?.m7;
  const m8 = data?.m8;
  const m9 = data?.m9;
  const m10 = data?.m10;

  return (
    <Layout
      banner={
        <SubBanner
          title="Executive Managerial Reports (M1–M10)"
          subtitle="Platform-wide statistical KPIs, visualizations, and CSV exports across operations, market pricing, maintenance, marketplace & governance"
          actions={
            <Link to="/admin/reports/detailed" className="btn btn-outline btn-sm">
              Open Detailed Reports (D1, D3, D4) →
            </Link>
          }
          primaryAction={{ label: "Refresh All", onClick: () => void refetch() }}
        />
      }
    >
      <PageSeo
        title="Executive Managerial Reports (M1–M10)"
        description="Executive statistical analytics across users, rent collection, districts, ratings, maintenance, marketplace, governance, and leasing funnel."
      />

      {error && <div className="alert alert-error">{error}</div>}
      {exportError && <div className="alert alert-error">{exportError}</div>}
      {filterError && <div className="alert alert-error">{filterError}</div>}

      <div className="statsRow">
        <StatCard
          label="Active Users / Banned"
          value={m1 ? `${m1.activeUsersCount} / ${m1.bannedUsersCount}` : "—"}
          subtitle={`${m1?.totalUsers ?? 0} total accounts`}
          variant="primary"
        />
        <StatCard
          label="Rent Collected (M2)"
          value={m2 ? formatCurrency(m2.totalCollected) : "—"}
          subtitle={
            m2 ? `${formatPercentage(m2.collectionRatePercent)} collection rate` : undefined
          }
          variant="success"
        />
        <StatCard
          label="Occupancy Rate (M4)"
          value={m4 ? formatPercentage(m4.platformOccupancyRatePercent) : "—"}
          subtitle={m4 ? `${m4.totalRented} rented of ${m4.totalProperties}` : undefined}
        />
        <StatCard
          label="Net Landlord Benchmark (M9)"
          value={m9 ? formatCurrency(m9.totalNetIncome) : "—"}
          subtitle={m9 ? `${m9.landlordCount} landlords` : undefined}
        />
      </div>

      <section className={styles.filterBar} aria-label="Managerial report filters">
        <form onSubmit={applyFilter} className={styles.dateControls}>
          <label className={styles.dateField}>
            From Date
            <input
              type="date"
              value={fromInput}
              onChange={(e) => setFromInput(e.target.value)}
            />
          </label>
          <label className={styles.dateField}>
            To Date
            <input
              type="date"
              value={toInput}
              onChange={(e) => setToInput(e.target.value)}
            />
          </label>
          <button type="submit" className="btn btn-primary btn-sm">
            Apply Dates
          </button>
          <div className={styles.presetsRow}>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => applyPreset("all")}>
              All Time
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => applyPreset("month")}>
              This Month
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => applyPreset("90d")}>
              Last 90 Days
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => applyPreset("year")}>
              This Year
            </button>
          </div>
        </form>

        <div className={styles.sectionTabs} role="tablist" aria-label="Report section">
          {(
            [
              { id: "all", label: "All 10 Reports" },
              { id: "partA", label: "Operations & Market (M1–M5)" },
              { id: "partB", label: "Maintenance, Finance & Governance (M6–M10)" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={section === t.id}
              className={`${styles.tabBtn} ${section === t.id ? styles.tabBtnActive : ""}`}
              onClick={() => setSection(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
      </section>

      <div className={styles.reportsGrid}>
        {showPartA && (
          <>
            {/* M1: Platform Overview */}
            <ChartCard
              title="M1 · Platform Overview"
              subtitle="Users by role, property inventory breakdown, and active leases"
              actions={renderExportBtn("platform-overview")}
              loading={loading}
              isEmpty={!m1 || m1.totalProperties === 0}
              kpis={
                m1
                  ? [
                      { label: "Users", value: m1.totalUsers },
                      { label: "Tenants / Landlords", value: `${m1.tenantsCount} / ${m1.landlordsCount}` },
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
                          fill={CHART_COLORS[idx % CHART_COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip formatter={(val) => formatNumberTooltip(val)} />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </ChartCard>

            {/* M2: Revenue Collection */}
            <ChartCard
              title="M2 · Revenue & Rent Collection"
              subtitle="Completed rent payments (Min / Max / Avg / Total), collection rate & monthly trend"
              actions={renderExportBtn("revenue-collection")}
              loading={loading}
              isEmpty={!m2 || (m2.monthlyTrend.length === 0 && m2.completedPaymentsCount === 0)}
              kpis={
                m2
                  ? [
                      { label: "Collected", value: formatCurrency(m2.totalCollected) },
                      { label: "Avg / Min / Max", value: `${formatCurrency(m2.averagePayment)} / ${formatCurrency(m2.minPayment)} / ${formatCurrency(m2.maxPayment)}` },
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
                    <Bar dataKey="billedAmount" name="Billed" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="collectedAmount" name="Collected" fill="#10b981" radius={[4, 4, 0, 0]} />
                  </ComposedChart>
                </ResponsiveContainer>
              )}
            </ChartCard>

            {/* M3: District Pricing Benchmark */}
            <ChartCard
              title="M3 · District Pricing Benchmark"
              subtitle="Min, Avg, and Max monthly rent grouped by District"
              actions={renderExportBtn("district-pricing")}
              loading={loading}
              isEmpty={!m3 || m3.districts.length === 0}
              kpis={
                m3
                  ? [
                      { label: "Districts", value: m3.districts.length },
                      { label: "Platform Avg", value: formatCurrency(m3.platformAvgRent) },
                      { label: "Min / Max", value: `${formatCurrency(m3.platformMinRent)} / ${formatCurrency(m3.platformMaxRent)}` },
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
                    <Bar dataKey="minRent" name="Min Rent" fill="#06b6d4" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="avgRent" name="Avg Rent" fill="#2563eb" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="maxRent" name="Max Rent" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </ChartCard>

            {/* M4: District Occupancy */}
            <ChartCard
              title="M4 · District Occupancy & Availability"
              subtitle="Rented vs. Available units and occupancy % per District"
              actions={renderExportBtn("district-occupancy")}
              loading={loading}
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
                    <Bar dataKey="rentedCount" name="Rented" stackId="a" fill="#2563eb" />
                    <Bar dataKey="availableCount" name="Available" stackId="a" fill="#10b981" />
                    <Bar dataKey="underMaintenanceCount" name="Maintenance" stackId="a" fill="#f59e0b" />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </ChartCard>

            {/* M5: Ratings Benchmark */}
            <div className={styles.fullSpan}>
              <ChartCard
                title="M5 · Three-Way Ratings Benchmark (Properties, Landlords & Tenants)"
                subtitle="Aggregated via vw_Rental_Property_Ratings, vw_Landlord_Ratings & vw_Tenant_Ratings"
                actions={renderExportBtn("ratings-benchmark")}
                loading={loading}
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
                            {m5.topProperties.map((item) => (
                              <li key={`${item.name}-${item.subtitle}`} className={styles.rankItem}>
                                <span>
                                  {item.name} <span className={styles.rankMeta}>({item.subtitle})</span>
                                </span>
                                <strong>★ {item.avgRating.toFixed(2)} ({item.reviewCount})</strong>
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
                            {m5.topLandlords.map((item) => (
                              <li key={item.name} className={styles.rankItem}>
                                <span>{item.name}</span>
                                <strong>★ {item.avgRating.toFixed(2)} ({item.reviewCount})</strong>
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
                            {m5.topTenants.map((item) => (
                              <li key={item.name} className={styles.rankItem}>
                                <span>{item.name}</span>
                                <strong>★ {item.avgRating.toFixed(2)} ({item.reviewCount})</strong>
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
                      <Bar dataKey="minRating" name="Min Rating" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="avgRating" name="Avg Rating" fill="#2563eb" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="maxRating" name="Max Rating" fill="#10b981" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </ChartCard>
            </div>
          </>
        )}

        {showPartB && (
          <>
            {/* M6: Maintenance KPIs */}
            <ChartCard
              title="M6 · Maintenance Operations & Cost KPIs"
              subtitle="Volume by status/district, resolution SLA days, and actual vs. Landlord expenses"
              actions={renderExportBtn("maintenance-kpis")}
              loading={loading}
              isEmpty={!m6 || m6.totalRequests === 0}
              kpis={
                m6
                  ? [
                      { label: "Requests", value: m6.totalRequests },
                      { label: "Avg / Max Days", value: `${m6.avgResolutionDays} / ${m6.maxResolutionDays}` },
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
                    <Bar dataKey="totalCost" name="Total Cost (EGP)" fill="#ef4444" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="avgCost" name="Avg Cost (EGP)" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </ChartCard>

            {/* M7: Service Marketplace KPIs */}
            <ChartCard
              title="M7 · Service Marketplace Spend KPIs"
              subtitle="Order totals (Min / Max / Avg) and spend share by Service Package category"
              actions={renderExportBtn("marketplace-kpis")}
              loading={loading}
              isEmpty={!m7 || m7.categories.length === 0}
              kpis={
                m7
                  ? [
                      { label: "Orders", value: `${m7.totalOrders} (${m7.completedOrders} done)` },
                      { label: "Total Value", value: formatCurrency(m7.totalOrderValue) },
                      { label: "Avg Order", value: formatCurrency(m7.avgOrderTotal) },
                      { label: "Min / Max", value: `${formatCurrency(m7.minOrderTotal)} / ${formatCurrency(m7.maxOrderTotal)}` },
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
                          fill={CHART_COLORS[idx % CHART_COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip formatter={(val) => formatNumberTooltip(val, true)} />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </ChartCard>

            {/* M8: Governance KPIs */}
            <ChartCard
              title="M8 · Governance, Complaints & Penalties KPIs"
              subtitle="Complaints turnaround, Direct vs. Complaint penalties & active Ban metrics"
              actions={renderExportBtn("governance-kpis")}
              loading={loading}
              isEmpty={!m8 || (m8.totalComplaints === 0 && m8.totalFinancialPenaltiesCount === 0 && m8.totalBansIssued === 0)}
              kpis={
                m8
                  ? [
                      { label: "Complaints", value: m8.totalComplaints },
                      { label: "Avg Resolution", value: `${m8.avgComplaintResolutionHours} hrs` },
                      { label: "Penalties Total", value: formatCurrency(m8.totalFinancialPenaltiesAmount) },
                      { label: "Active / Perm Bans", value: `${m8.activeBansCount} / ${m8.permanentBansCount}` },
                    ]
                  : undefined
              }
            >
              {m8 && (
                <ResponsiveContainer width="100%" height={270}>
                  <BarChart data={m8.complaintsByStatus}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                    <XAxis dataKey="label" />
                    <YAxis />
                    <Tooltip formatter={(val) => formatNumberTooltip(val)} />
                    <Legend />
                    <Bar dataKey="count" name="Complaints" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </ChartCard>

            {/* M10: Leasing Funnel */}
            <ChartCard
              title="M10 · Leasing Conversion Funnel"
              subtitle="Viewings completion/no-show %, Application approval %, and Lease duration & deposit stats"
              actions={renderExportBtn("leasing-funnel")}
              loading={loading}
              isEmpty={!m10 || (m10.totalViewings === 0 && m10.totalApplications === 0 && m10.totalLeases === 0)}
              kpis={
                m10
                  ? [
                      { label: "Viewing Completion", value: formatPercentage(m10.viewingCompletionRatePercent) },
                      { label: "App Approval", value: formatPercentage(m10.applicationApprovalRatePercent) },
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
                    <Tooltip formatter={(val) => formatNumberTooltip(val)} />
                    <Legend />
                    <Bar dataKey="count" name="Volume" fill="#06b6d4" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </ChartCard>

            {/* M9: Landlord Net Benchmark */}
            <div className={styles.fullSpan}>
              <ChartCard
                title="M9 · Landlord Net Income & Expense Benchmark"
                subtitle="Landlord-only Rent Collected vs. Expenses (Maintenance, Service Order, Penalty, Other) & Net Income"
                actions={renderExportBtn("landlord-net-benchmark")}
                loading={loading}
                isEmpty={!m9 || (m9.landlords.length === 0 && m9.expensesByCategory.length === 0)}
                kpis={
                  m9
                    ? [
                        { label: "Total Rent", value: formatCurrency(m9.totalRentCollected) },
                        { label: "Total Expenses", value: formatCurrency(m9.totalExpenses) },
                        { label: "Avg Net Income", value: formatCurrency(m9.avgLandlordNetIncome) },
                        { label: "Min / Max Net", value: `${formatCurrency(m9.minLandlordNetIncome)} / ${formatCurrency(m9.maxLandlordNetIncome)}` },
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
                          {m9.landlords.slice(0, 10).map((item) => (
                            <tr key={item.landlordName}>
                              <td><strong>{item.landlordName}</strong></td>
                              <td>{item.propertyCount}</td>
                              <td>{formatCurrency(item.rentCollected)}</td>
                              <td>{formatCurrency(item.totalExpenses)}</td>
                              <td><strong>{formatCurrency(item.netIncome)}</strong></td>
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
                      <Bar dataKey="rentCollected" name="Rent Collected" fill="#10b981" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="totalExpenses" name="Expenses" fill="#ef4444" radius={[4, 4, 0, 0]} />
                      <Line type="monotone" dataKey="netIncome" name="Net Income" stroke="#2563eb" strokeWidth={2.5} />
                    </ComposedChart>
                  </ResponsiveContainer>
                )}
              </ChartCard>
            </div>
          </>
        )}
      </div>
    </Layout>
  );
};
