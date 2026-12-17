import React from "react";
import { Link } from "react-router-dom";
import { SubBanner } from "../../../components/banner/SubBanner";
import { StatCard } from "../../../components/card/StatCard";
import { ErrorState } from "../../../components/common/ErrorState";
import { PageSeo } from "../../../components/common/PageSeo";
import { Layout } from "../../../components/layout/Layout";
import { StatCardSkeleton } from "../../../components/skeleton";
import type { ManagerialEndpointKey } from "../../../services/apis/admin/ReportAPIs";
import { formatCurrency, formatPercentage } from "../../../utils/Formatter";
import styles from "./AdminManagerialReportsPage.module.css";
import { ManagerialPartACharts } from "./components/ManagerialPartACharts";
import { ManagerialPartBCharts } from "./components/ManagerialPartBCharts";
import { useManagerialReports } from "./hooks/useManagerialReports";

export const AdminManagerialReportsPage: React.FC = () => {
  const {
    data,
    isPending,
    isFetching,
    isError,
    parsedError,
    refetch,
    fromInput,
    setFromInput,
    toInput,
    setToInput,
    section,
    setSection,
    exportingKey,
    exportError,
    filterError,
    applyFilter,
    applyPreset,
    handleExport,
  } = useManagerialReports();

  const renderExportBtn = (key: ManagerialEndpointKey) => (
    <button
      type="button"
      data-testid={`export-${key}-csv`}
      className="btn btn-outline btn-sm"
      disabled={exportingKey === key || isPending}
      onClick={() => void handleExport(key)}
    >
      {exportingKey === key ? "Exporting..." : "Export CSV"}
    </button>
  );

  const showPartA = section === "all" || section === "partA";
  const showPartB = section === "all" || section === "partB";

  const m1 = data?.m1;
  const m2 = data?.m2;
  const m4 = data?.m4;
  const m9 = data?.m9;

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
          primaryAction={{
            label: isFetching && !isPending ? "Refreshing..." : "Refresh All",
            onClick: () => void refetch(),
          }}
        />
      }
    >
      <PageSeo
        title="Executive Managerial Reports (M1–M10)"
        description="Executive statistical analytics across users, rent collection, districts, ratings, maintenance, marketplace, governance, and leasing funnel."
      />

      {isError && <ErrorState error={parsedError} onRetry={() => void refetch()} />}
      {exportError && (
        <div className="alert alert-error" role="alert">
          {exportError}
        </div>
      )}
      {filterError && (
        <div className="alert alert-error" role="alert">
          {filterError}
        </div>
      )}

      {isPending ? (
        <StatCardSkeleton count={4} label="Loading executive metrics..." />
      ) : (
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
      )}

      <section className={styles.filterBar} aria-label="Managerial report filters">
        <form onSubmit={applyFilter} className={styles.dateControls}>
          <label htmlFor="m-from-date" className={styles.dateField}>
            From Date
            <input
              id="m-from-date"
              type="date"
              max={toInput || undefined}
              value={fromInput}
              onChange={(e) => setFromInput(e.target.value)}
            />
          </label>
          <label htmlFor="m-to-date" className={styles.dateField}>
            To Date
            <input
              id="m-to-date"
              type="date"
              min={fromInput || undefined}
              value={toInput}
              onChange={(e) => setToInput(e.target.value)}
            />
          </label>
          <button type="submit" className="btn btn-primary btn-sm">
            Apply Dates
          </button>
          <div className={styles.presetsRow}>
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
              onClick={() => applyPreset("90d")}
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
        </form>

        <p className="field-hint" style={{ margin: 0 }}>
          Date range filters apply to M2 and M6–M10. M1, M3, M4, and M5 always reflect current
          platform snapshots.
        </p>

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
          <ManagerialPartACharts
            m1={data?.m1}
            m2={data?.m2}
            m3={data?.m3}
            m4={data?.m4}
            m5={data?.m5}
            loading={isPending}
            isFetching={isFetching}
            renderExportBtn={renderExportBtn}
          />
        )}

        {showPartB && (
          <ManagerialPartBCharts
            m6={data?.m6}
            m7={data?.m7}
            m8={data?.m8}
            m9={data?.m9}
            m10={data?.m10}
            loading={isPending}
            isFetching={isFetching}
            renderExportBtn={renderExportBtn}
          />
        )}
      </div>
    </Layout>
  );
};