import React from "react";
import { BaseModal } from "./BaseModal";
import styles from "./ConfirmModal.module.css";

export type ConfirmModalVariant = "primary" | "danger" | "warning" | "success";

interface ConfirmModalProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  variant?: ConfirmModalVariant;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel = "Cancel",
  variant = "primary",
  busy = false,
  onConfirm,
  onCancel,
}) => {
  const confirmVariantClass =
    variant === "danger"
      ? styles.btnDanger
      : variant === "success"
        ? styles.btnSuccess
        : variant === "warning"
          ? styles.btnWarning
          : styles.btnPrimary;

  return (
    <BaseModal
      open={open}
      title={title}
      titleId="confirm-modal-title"
      size="sm"
      busy={busy}
      onClose={onCancel}
    >
      <p className={styles.message}>{message}</p>
      <div className={styles.actions}>
        <button
          type="button"
          className={`${styles.btn} ${styles.btnCancel}`}
          disabled={busy}
          onClick={onCancel}
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          className={`${styles.btn} ${confirmVariantClass}`}
          disabled={busy}
          onClick={onConfirm}
        >
          {busy ? "Processing..." : confirmLabel}
        </button>
      </div>
    </BaseModal>
  );
};
