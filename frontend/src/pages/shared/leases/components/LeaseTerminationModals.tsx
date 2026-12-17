import React, { useState } from "react";
import { ConfirmModal } from "../../../../components/modal/ConfirmModal";
import { useToast } from "../../../../hooks/useToast";
import { queryClient } from "../../../../hooks/queryClient";
import { queryKeys } from "../../../../hooks/queryKeys";
import { getErrorMessage } from "../../../../utils/ErrorHandling";
import { leasesApi } from "../../../../services/apis/shared/LeaseAPIs";

export type LeaseActionKind = "request" | "cancel" | "approve" | "reject" | "terminate";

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

  const dialogConfig = (() => {
    if (!target) return null;
    const addr = target.propertyAddress;
    switch (target.kind) {
      case "request":
        return {
          title: "Request Lease Termination",
          message: `Submitting this request will mark the lease for "${addr}" as Pending Termination until an Admin reviews and approves it.`,
          confirmLabel: "Submit Termination Request",
          variant: "warning" as const,
        };
      case "cancel":
        return {
          title: "Cancel Termination Request",
          message: `Cancel your pending termination request for "${addr}"? The lease will return to Active status.`,
          confirmLabel: "Cancel Request",
          variant: "primary" as const,
        };
      case "approve":
        return {
          title: "Approve Lease Termination",
          message: `Approve termination for "${addr}"? The lease will be marked Terminated and the property will return to Available (if no other ongoing lease exists).`,
          confirmLabel: "Approve Termination",
          variant: "danger" as const,
        };
      case "reject":
        return {
          title: "Reject Termination Request",
          message: `Reject the landlord's termination request for "${addr}"? The lease will return to Active and the property will remain Rented.`,
          confirmLabel: "Reject Request",
          variant: "primary" as const,
        };
      case "terminate":
        return {
          title: "Directly Terminate Lease",
          message: `Directly terminate the active lease for "${addr}"? The lease will be marked Terminated and the property will return to Available (if no other ongoing lease exists).`,
          confirmLabel: "Terminate Lease",
          variant: "danger" as const,
        };
    }
  })();

  const handleConfirm = async () => {
    if (!target) return;
    setBusy(true);
    try {
      if (target.kind === "request") {
        await leasesApi.requestLeaseTermination(target.leaseId);
        toast.success(
          `Termination requested for ${target.propertyAddress}. Awaiting Admin approval.`
        );
      } else if (target.kind === "cancel") {
        await leasesApi.cancelLeaseTerminationRequest(target.leaseId);
        toast.success(
          `Termination request cancelled for ${target.propertyAddress}. Lease is Active again.`
        );
      } else if (target.kind === "approve") {
        const updated = await leasesApi.approveLeaseTermination(target.leaseId);
        toast.success(
          `Termination approved for ${target.propertyAddress}. Property status is now ${updated.property.status}.`
        );
      } else if (target.kind === "reject") {
        await leasesApi.rejectLeaseTermination(target.leaseId);
        toast.success(
          `Termination request rejected for ${target.propertyAddress}. Lease returned to Active.`
        );
      } else {
        const updated = await leasesApi.terminate(target.leaseId);
        toast.success(
          `Lease terminated for ${target.propertyAddress}. Property status is now ${updated.property.status}.`
        );
      }

      await queryClient.invalidateQueries({ queryKey: queryKeys.leases.all });
      await queryClient.invalidateQueries({ queryKey: queryKeys.properties.all });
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
