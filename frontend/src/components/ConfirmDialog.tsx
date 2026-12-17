import React from "react";
import { BaseModal } from "./modal/BaseModal";

interface Props {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  confirmVariant?: "primary" | "danger" | "success" | "warning";
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<Props> = ({
  open,
  title,
  message,
  confirmLabel,
  confirmVariant = "primary",
  busy = false,
  onConfirm,
  onCancel,
}) => {
  return (
    <BaseModal
      open={open}
      title={title}
      titleId="confirm-dialog-title"
      size="sm"
      busy={busy}
      onClose={onCancel}
    >
      <p>{message}</p>
      <div className="modal-actions">
        <button type="button" className="btn btn-outline" disabled={busy} onClick={onCancel}>
          Cancel
        </button>
        <button
          type="button"
          className={`btn btn-${confirmVariant}`}
          disabled={busy}
          onClick={onConfirm}
        >
          {busy ? "Processing..." : confirmLabel}
        </button>
      </div>
    </BaseModal>
  );
};
