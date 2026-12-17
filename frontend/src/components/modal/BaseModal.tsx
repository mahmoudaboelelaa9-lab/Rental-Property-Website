import React, { useEffect, useId, useRef } from "react";
import styles from "./BaseModal.module.css";

interface BaseModalProps {
  open: boolean;
  title?: string;
  subtitle?: string;
  titleId?: string;
  size?: "sm" | "md" | "lg";
  busy?: boolean;
  showCloseButton?: boolean;
  onClose: () => void;
  children: React.ReactNode;
}

export const BaseModal: React.FC<BaseModalProps> = ({
  open,
  title,
  subtitle,
  titleId,
  size = "md",
  busy = false,
  showCloseButton = false,
  onClose,
  children,
}) => {
  const generatedTitleId = useId();
  const resolvedTitleId = titleId ?? generatedTitleId;
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const focusTimer = window.setTimeout(() => {
      const target = dialogRef.current?.querySelector<HTMLElement>(
        "input:not([disabled]):not([readonly]), select:not([disabled]), textarea:not([disabled]), button:not([disabled])"
      );
      (target ?? dialogRef.current)?.focus();
    }, 0);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = prevOverflow;
      previousFocusRef.current?.focus();
    };
  }, [open, busy, onClose]);

  if (!open) return null;

  const sizeClass = size === "lg" ? styles.dialogLg : size === "sm" ? styles.dialogSm : "";

  return (
    <div
      className={styles.backdrop}
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busy) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        className={`${styles.dialog} ${sizeClass}`.trim()}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? resolvedTitleId : titleId}
        tabIndex={-1}
      >
        {(title || showCloseButton) && (
          <div className={styles.header}>
            <div>
              {title && (
                <h3 id={resolvedTitleId} className={styles.title}>
                  {title}
                </h3>
              )}
              {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
            </div>
            {showCloseButton && (
              <button
                type="button"
                className={styles.closeBtn}
                disabled={busy}
                onClick={onClose}
                aria-label="Close dialog"
              >
                ✕
              </button>
            )}
          </div>
        )}
        {children}
      </div>
    </div>
  );
};
