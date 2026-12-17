import React from "react";
import { Link } from "react-router-dom";
import styles from "./EmptyState.module.css";

interface EmptyStateProps {
  title?: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  actionTo?: string;
  icon?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title = "No records found",
  description,
  actionLabel,
  onAction,
  actionTo,
  icon,
}) => {
  return (
    <div className={styles.box}>
      <div className={styles.icon} aria-hidden="true">
        {icon ?? (
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="12" cy="12" r="9" />
            <line x1="9" y1="10" x2="15" y2="10" />
            <line x1="9" y1="14" x2="13" y2="14" />
          </svg>
        )}
      </div>
      <h3 className={styles.title}>{title}</h3>
      <p className={styles.description}>{description}</p>
      {actionLabel && onAction && (
        <button type="button" className={`btn btn-primary ${styles.action}`} onClick={onAction}>
          {actionLabel}
        </button>
      )}
      {actionLabel && !onAction && actionTo && (
        <Link to={actionTo} className={`btn btn-primary ${styles.action}`}>
          {actionLabel}
        </Link>
      )}
    </div>
  );
};
