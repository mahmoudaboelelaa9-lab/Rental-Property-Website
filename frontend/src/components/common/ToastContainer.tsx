import React from "react";
import { useToast } from "../../hooks/useToast";
import styles from "./ToastContainer.module.css";

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useToast();

  if (toasts.length === 0) return null;

  return (
    <div className={styles.container} aria-live="polite" aria-atomic="false">
      {toasts.map((toast) => (
        <div key={toast.id} className={`${styles.toast} ${styles[toast.variant]}`} role="status">
          <div className={styles.body}>
            {toast.title && <span className={styles.title}>{toast.title}</span>}
            <span className={styles.message}>{toast.message}</span>
          </div>
          <button
            type="button"
            className={styles.closeBtn}
            aria-label="Dismiss notification"
            onClick={() => dismissToast(toast.id)}
          >
            ✕
          </button>
        </div>
      ))}
    </div>
  );
};
