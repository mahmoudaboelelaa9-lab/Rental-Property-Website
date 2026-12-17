import React from "react";
import { parseProblemDetails } from "../../utils/ErrorHandling";
import styles from "./ErrorState.module.css";

interface ErrorStateProps {
  error: unknown;
  title?: string;
  fallbackMessage?: string;
  onRetry?: () => void;
  retryLabel?: string;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  error,
  title,
  fallbackMessage = "We could not load this information right now.",
  onRetry,
  retryLabel = "Try Again",
}) => {
  const parsed =
    typeof error === "string"
      ? { title: title || "Unable to load data", message: error, traceId: undefined }
      : parseProblemDetails(error, fallbackMessage);

  return (
    <div className={styles.box} role="alert">
      <div className={styles.header}>
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="8" x2="12" y2="12" />
          <line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
        <span>{title || parsed.title || "Something went wrong"}</span>
      </div>
      <p className={styles.message}>{parsed.message}</p>
      {parsed.traceId && <p className={styles.trace}>Reference ID: {parsed.traceId}</p>}
      {onRetry && (
        <div className={styles.actions}>
          <button type="button" className="btn btn-outline btn-sm" onClick={onRetry}>
            {retryLabel}
          </button>
        </div>
      )}
    </div>
  );
};
