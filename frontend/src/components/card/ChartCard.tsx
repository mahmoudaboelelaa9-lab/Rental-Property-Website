import React from "react";
import { EmptyState } from "../common/EmptyState";
import { ChartSkeleton } from "../skeleton/ChartSkeleton";
import styles from "./ChartCard.module.css";

export interface ChartKpiSummaryItem {
  label: string;
  value: React.ReactNode;
}

interface ChartCardProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  kpis?: ChartKpiSummaryItem[];
  loading?: boolean;
  isFetching?: boolean;
  isEmpty?: boolean;
  emptyMessage?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export const ChartCard: React.FC<ChartCardProps> = ({
  title,
  subtitle,
  actions,
  kpis,
  loading = false,
  isFetching = false,
  isEmpty = false,
  emptyMessage = "No data available for the selected filters.",
  children,
  footer,
}) => {
  return (
    <section className={styles.card}>
      <header className={styles.header}>
        <div className={styles.titleGroup}>
          <h3 className={styles.title}>{title}</h3>
          {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
        </div>
        <div className={styles.actions}>
          {isFetching && !loading && (
            <span className="subtitle" style={{ fontSize: "0.78rem" }} aria-live="polite">
              Refreshing...
            </span>
          )}
          {actions}
        </div>
      </header>

      {kpis && kpis.length > 0 && !loading && (
        <div className={styles.kpiStrip}>
          {kpis.map((item) => (
            <div key={item.label} className={styles.kpiItem}>
              <span className={styles.kpiLabel}>{item.label}</span>
              <span className={styles.kpiValue}>{item.value}</span>
            </div>
          ))}
        </div>
      )}

      {loading ? (
        <ChartSkeleton showKpis={Boolean(kpis && kpis.length > 0)} label={`Loading ${title}...`} />
      ) : isEmpty ? (
        <EmptyState title="No Analytics Data" description={emptyMessage} />
      ) : (
        <div className={styles.chartBody}>{children}</div>
      )}

      {footer && <div className={styles.footer}>{footer}</div>}
    </section>
  );
};
