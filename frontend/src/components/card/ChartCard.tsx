import React from "react";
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
        {actions && <div className={styles.actions}>{actions}</div>}
      </header>

      {kpis && kpis.length > 0 && (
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
        <div className={styles.emptyState}>Loading analytics...</div>
      ) : isEmpty ? (
        <div className={styles.emptyState}>{emptyMessage}</div>
      ) : (
        <div className={styles.chartBody}>{children}</div>
      )}

      {footer && <div className={styles.footer}>{footer}</div>}
    </section>
  );
};
