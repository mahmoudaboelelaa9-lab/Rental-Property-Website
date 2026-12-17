import React from "react";
import { Link } from "react-router-dom";
import styles from "./StatCard.module.css";

export type StatCardVariant = "default" | "primary" | "success" | "warning" | "danger";

interface StatCardProps {
  label: string;
  value: React.ReactNode;
  subtitle?: string;
  icon?: React.ReactNode;
  variant?: StatCardVariant;
  footerLink?: {
    to: string;
    label: string;
  };
}

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  subtitle,
  icon,
  variant = "default",
  footerLink,
}) => {
  const variantClass =
    variant === "primary"
      ? styles.variantPrimary
      : variant === "success"
        ? styles.variantSuccess
        : variant === "warning"
          ? styles.variantWarning
          : variant === "danger"
            ? styles.variantDanger
            : "";

  return (
    <div className={styles.card}>
      <div className={styles.topRow}>
        <span className={styles.label}>{label}</span>
        {icon && <span className={styles.icon}>{icon}</span>}
      </div>
      <div className={variantClass ? `${styles.value} ${variantClass}` : styles.value}>{value}</div>
      {subtitle && <div className={styles.subtitle}>{subtitle}</div>}
      {footerLink && (
        <Link to={footerLink.to} className={styles.footerLink}>
          {footerLink.label} →
        </Link>
      )}
    </div>
  );
};
