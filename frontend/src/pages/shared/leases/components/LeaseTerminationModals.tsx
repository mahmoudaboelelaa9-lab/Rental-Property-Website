import React, { useState } from "react";
import { ConfirmModal } from "../../../../components/modal/ConfirmModal";
import { useToast } from "../../../../hooks/useToast";
import { queryClient } from "../../../../hooks/queryClient";
import { getErrorMessage } from "../../../../utils/ErrorHandling";
import { leasesApi } from "../../../../services/apis/shared/LeaseAPIs";

export type LeaseActionKind = "terminate";

export interface LeaseActionTarget {
  kind: LeaseActionKind;
  leaseId: number;
  propertyAddress: string;
}

interface LeaseTerminationModalsProps {
  target: LeaseActionTarget | null;
  onClose: () => void;
  onSuccess?: () => void;
}

export const LeaseTerminationModals: React.FC<LeaseTerminationModalsProps> = ({
  target,
  onClose,
  onSuccess,
}) => {
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  const dialogConfig = target
    ? {
        title: "Directly Terminate Lease",
        message: `Directly terminate the active lease for "${target.propertyAddress}"? The lease will be marked Terminated and the property will return to Available (if no other ongoing lease exists).`,
        confirmLabel: "Terminate Lease",
        variant: "danger" as const,
      }
    : null;

  const handleConfirm = async () => {
    if (!target) return;
    setBusy(true);
    try {
      const updated = await leasesApi.terminate(target.leaseId);
      toast.success(
        `Lease terminated for ${target.propertyAddress}. Property status is now ${updated.property.status}.`
      );

      await queryClient.invalidateQueries({
        predicate: (query) =>
          query.queryKey.includes("leases") || query.queryKey.includes("properties"),
      });
      onClose();
      onSuccess?.();
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to process lease action."));
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <ConfirmModal
      open={dialogConfig != null}
      title={dialogConfig?.title ?? ""}
      message={dialogConfig?.message ?? ""}
      confirmLabel={dialogConfig?.confirmLabel ?? "Confirm"}
      variant={dialogConfig?.variant ?? "primary"}
      busy={busy}
      onConfirm={handleConfirm}
      onCancel={onClose}
    />
  );
};
