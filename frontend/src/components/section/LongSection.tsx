import React from "react";
import styles from "./LongSection.module.css";

interface LongSectionProps {
  title: string;
  subtitle?: string;
  headerAction?: React.ReactNode;
  noPadding?: boolean;
  children: React.ReactNode;
}

export const LongSection: React.FC<LongSectionProps> = ({
  title,
  subtitle,
  headerAction,
  noPadding = false,
  children,
}) => {
  return (
    <section className={styles.section}>
      <header className={styles.header}>
        <div>
          <h2 className={styles.title}>{title}</h2>
          {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
        </div>
        {headerAction && <div>{headerAction}</div>}
      </header>
      <div className={noPadding ? styles.bodyFlush : styles.body}>{children}</div>
    </section>
  );
};
