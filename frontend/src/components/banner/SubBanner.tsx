import React from "react";
import { Link } from "react-router-dom";
import styles from "./SubBanner.module.css";

export interface BannerAction {
  label: string;
  onClick: () => void;
  disabled?: boolean;
}

interface SubBannerProps {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  badge?: React.ReactNode;
  backTo?: string;
  backLabel?: string;
  primaryAction?: BannerAction;
  deleteAction?: BannerAction;
  actions?: React.ReactNode;
}

export const SubBanner: React.FC<SubBannerProps> = ({
  title,
  subtitle,
  icon,
  badge,
  backTo,
  backLabel = "Back",
  primaryAction,
  deleteAction,
  actions,
}) => {
  return (
    <section className={styles.banner} aria-label={title}>
      {backTo && (
        <Link to={backTo} className={styles.backLink}>
          ← {backLabel}
        </Link>
      )}

      <div className={styles.mainRow}>
        <div className={styles.titleGroup}>
          {icon && (
            <div className={styles.iconBox} aria-hidden="true">
              {icon}
            </div>
          )}
          <div className={styles.titleMeta}>
            <div className={styles.titleRow}>
              <h1 className={styles.title}>{title}</h1>
              {badge}
            </div>
            {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
          </div>
        </div>

        {(primaryAction || deleteAction || actions) && (
          <div className={styles.actions}>
            {actions}
            {deleteAction && (
              <button
                type="button"
                className={styles.deleteBtn}
                disabled={deleteAction.disabled}
                onClick={deleteAction.onClick}
              >
                {deleteAction.label}
              </button>
            )}
            {primaryAction && (
              <button
                type="button"
                className={styles.primaryBtn}
                disabled={primaryAction.disabled}
                onClick={primaryAction.onClick}
              >
                {primaryAction.label}
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
