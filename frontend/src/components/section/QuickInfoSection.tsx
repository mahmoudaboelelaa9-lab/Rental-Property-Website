import React from "react";
import styles from "./QuickInfoSection.module.css";

export interface QuickInfoItem {
  label: string;
  value: React.ReactNode;
}

interface QuickInfoSectionProps {
  title: string;
  subtitle?: string;
  items?: QuickInfoItem[];
  children?: React.ReactNode;
  footer?: React.ReactNode;
}

export const QuickInfoSection: React.FC<QuickInfoSectionProps> = ({
  title,
  subtitle,
  items,
  children,
  footer,
}) => {
  return (
    <aside className={styles.aside}>
      <div className={styles.header}>
        <h3 className={styles.title}>{title}</h3>
        {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
      </div>

      {items && items.length > 0 && (
        <div className={styles.itemsList}>
          {items.map((item) => (
            <div key={item.label} className={styles.itemRow}>
              <span className={styles.itemLabel}>{item.label}</span>
              <span className={styles.itemValue}>{item.value}</span>
            </div>
          ))}
        </div>
      )}

      {children}

      {footer && <div className={styles.footer}>{footer}</div>}
    </aside>
  );
};
