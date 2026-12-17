import React, { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { useForm, useWatch } from "react-hook-form";
import { EmptyState } from "../../../../components/common/EmptyState";
import { ErrorState } from "../../../../components/common/ErrorState";
import { BaseModal } from "../../../../components/modal/BaseModal";
import { FormSkeleton, InlineSpinner } from "../../../../components/skeleton";
import { useToast } from "../../../../hooks/useToast";
import { queryClient } from "../../../../hooks/queryClient";
import { queryKeys } from "../../../../hooks/queryKeys";
import { fileComplaintSchema } from "../../../../schemas/governanceSchemas";
import { getErrorMessage } from "../../../../utils/ErrorHandling";
import { governanceApi } from "../../../../services/apis/shared/GovernanceAPIs";
import type { ComplaintLeaseOption } from "../../../../types/dtos/GovernanceDtos";

interface Props {
  open: boolean;
  preselectedLeaseId?: number;
  onClose: () => void;
  onCreated: () => void;
}

interface FileComplaintValues {
  leaseId: string;
  description: string;
}

const ComplaintFormBody: React.FC<{
  leases: readonly ComplaintLeaseOption[];
  preselectedLeaseId?: number;
  onClose: () => void;
  onCreated: () => void;
}> = ({ leases, preselectedLeaseId, onClose, onCreated }) => {
  const toast = useToast();
  const [serverError, setServerError] = useState("");

  const defaultLease =
    preselectedLeaseId && leases.some((l) => l.leaseId === preselectedLeaseId)
      ? String(preselectedLeaseId)
      : leases.length > 0
        ? String(leases[0].leaseId)
        : "";

  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FileComplaintValues>({
    resolver: zodResolver(fileComplaintSchema),
    defaultValues: { leaseId: defaultLease, description: "" },
  });

  const descriptionValue = useWatch({ control, name: "description" }) ?? "";

  const onSubmit = async (values: FileComplaintValues) => {
    setServerError("");
    try {
      await governanceApi.fileComplaint({
        leaseId: Number(values.leaseId),
        description: values.description.trim(),
      });
      await queryClient.invalidateQueries({ queryKey: queryKeys.governance.all });
      toast.success("Complaint submitted for administrator review.");
      onCreated();
      onClose();
    } catch (err) {
      setServerError(getErrorMessage(err, "Failed to submit complaint."));
    }
  };

  return (
    <>
      {serverError && (
        <div className="alert alert-error" role="alert">
          {serverError}
        </div>
      )}
      <form onSubmit={handleSubmit(onSubmit)} className="form" noValidate>
        <label htmlFor="complaint-lease-select">
          Select Lease / Property *
          <select
            id="complaint-lease-select"
            aria-invalid={Boolean(errors.leaseId)}
            {...register("leaseId")}
          >
            {leases.map((l) => (
              <option key={l.leaseId} value={l.leaseId}>
                {l.propertyAddress} ({l.district}) — {l.counterpartyRole}: {l.counterpartyName} [
                {l.leaseStatus}]
              </option>
            ))}
          </select>
          {errors.leaseId && (
            <span className="field-error" role="alert">
              {errors.leaseId.message}
            </span>
          )}
        </label>

        <label htmlFor="complaint-details">
          Complaint Details * (5–500 characters)
          <textarea
            id="complaint-details"
            rows={4}
            maxLength={500}
            placeholder="Describe the issue clearly (dates, breach of agreement, behavior, or billing concern)..."
            aria-invalid={Boolean(errors.description)}
            {...register("description")}
          />
          <span className="field-hint">{descriptionValue.trim().length} / 500 characters</span>
          {errors.description && (
            <span className="field-error" role="alert">
              {errors.description.message}
            </span>
          )}
        </label>

        <div className="modal-actions">
          <button
            type="button"
            className="btn btn-outline"
            disabled={isSubmitting}
            onClick={onClose}
          >
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
            {isSubmitting && <InlineSpinner />}
            {isSubmitting ? "Submitting..." : "Submit Complaint"}
          </button>
        </div>
      </form>
    </>
  );
};

const FileComplaintContent: React.FC<{
  preselectedLeaseId?: number;
  onClose: () => void;
  onCreated: () => void;
}> = ({ preselectedLeaseId, onClose, onCreated }) => {
  const leasesQuery = useQuery({
    queryKey: queryKeys.governance.complaintLeases(),
    queryFn: ({ signal }) => governanceApi.getMyComplaintLeases(signal),
  });

  if (leasesQuery.isPending) {
    return <FormSkeleton fields={2} twoColumn={false} label="Loading your lease contracts..." />;
  }

  if (leasesQuery.isError) {
    return <ErrorState error={leasesQuery.error} onRetry={() => void leasesQuery.refetch()} />;
  }

  const leases = leasesQuery.data ?? [];
  if (leases.length === 0) {
    return (
      <EmptyState
        title="No Eligible Leases"
        description="You do not have any lease contracts to file a complaint against."
        actionLabel="Close"
        onAction={onClose}
      />
    );
  }

  return (
    <ComplaintFormBody
      key={preselectedLeaseId ?? leases[0].leaseId}
      leases={leases}
      preselectedLeaseId={preselectedLeaseId}
      onClose={onClose}
      onCreated={onCreated}
    />
  );
};

export const FileComplaintModal: React.FC<Props> = ({
  open,
  preselectedLeaseId,
  onClose,
  onCreated,
}) => {
  return (
    <BaseModal
      open={open}
      title="File a Lease Complaint"
      subtitle="Submit an issue to platform administrators for investigation and resolution."
      titleId="file-complaint-title"
      size="lg"
      showCloseButton
      onClose={onClose}
    >
      {open && (
        <FileComplaintContent
          preselectedLeaseId={preselectedLeaseId}
          onClose={onClose}
          onCreated={onCreated}
        />
      )}
    </BaseModal>
  );
};
