import React, { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { BaseModal } from "../../../../components/modal/BaseModal";
import { InlineSpinner } from "../../../../components/skeleton";
import { useToast } from "../../../../hooks/useToast";
import { queryClient } from "../../../../hooks/queryClient";
import { queryKeys } from "../../../../hooks/queryKeys";
import {
  adminLeaseEditSchema,
  type AdminLeaseEditValues,
} from "../../../../schemas/leasingSchemas";
import { getErrorMessage } from "../../../../utils/ErrorHandling";
import {
  blockInvalidNumericKeys,
  getLocalTodayStr,
  MAX_NUMERIC_VALUE,
} from "../../../../utils/validation";
import { leasesApi } from "../../../../services/apis/shared/LeaseAPIs";
import type { LeaseDetail } from "../../../../types/dtos/LeaseDtos";

interface LeaseAdminEditModalProps {
  open: boolean;
  lease: LeaseDetail;
  onClose: () => void;
}

const LeaseAdminEditBody: React.FC<{
  lease: LeaseDetail;
  busy: boolean;
  setBusy: (b: boolean) => void;
  onClose: () => void;
}> = ({ lease, busy, setBusy, onClose }) => {
  const toast = useToast();
  const [serverError, setServerError] = useState("");

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<AdminLeaseEditValues>({
    resolver: zodResolver(adminLeaseEditSchema),
    defaultValues: {
      startDate: lease.startDate,
      endDate: lease.endDate,
      securityDeposit: lease.securityDeposit ?? 0,
      termsAndConditions: lease.termsAndConditions || "",
    },
  });

  const onSubmit = async (values: AdminLeaseEditValues) => {
    setServerError("");
    setBusy(true);
    try {
      const res = await leasesApi.updateAsAdmin(lease.leaseId, {
        startDate: values.startDate || null,
        endDate: values.endDate,
        securityDeposit: values.securityDeposit,
        termsAndConditions: values.termsAndConditions?.trim() || null,
      });
      toast.success(res.message || "Lease terms updated successfully.");
      await queryClient.invalidateQueries({ queryKey: queryKeys.leases.all });
      onClose();
    } catch (err) {
      setServerError(getErrorMessage(err, "Failed to update lease."));
    } finally {
      setBusy(false);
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
        <div className="form-row">
          <label htmlFor="admin-lease-start">
            Start Date *
            <input
              id="admin-lease-start"
              type="date"
              aria-invalid={Boolean(errors.startDate)}
              {...register("startDate")}
            />
            {errors.startDate && (
              <span className="field-error" role="alert">
                {errors.startDate.message}
              </span>
            )}
          </label>
          <label htmlFor="admin-lease-end">
            End Date *
            <input
              id="admin-lease-end"
              type="date"
              min={getLocalTodayStr()}
              aria-invalid={Boolean(errors.endDate)}
              {...register("endDate")}
            />
            {errors.endDate && (
              <span className="field-error" role="alert">
                {errors.endDate.message}
              </span>
            )}
          </label>
        </div>

        <label htmlFor="admin-lease-deposit">
          Security Deposit (EGP)
          <input
            id="admin-lease-deposit"
            type="number"
            min={0}
            max={MAX_NUMERIC_VALUE}
            step="0.01"
            aria-invalid={Boolean(errors.securityDeposit)}
            onKeyDown={(e) => blockInvalidNumericKeys(e, true)}
            {...register("securityDeposit")}
          />
          <span className="field-hint">
            Allowed range: 0 to {MAX_NUMERIC_VALUE.toLocaleString()} EGP.
          </span>
          {errors.securityDeposit && (
            <span className="field-error" role="alert">
              {errors.securityDeposit.message}
            </span>
          )}
        </label>

        <label htmlFor="admin-lease-terms">
          Terms & Conditions
          <textarea
            id="admin-lease-terms"
            rows={4}
            maxLength={1000}
            aria-invalid={Boolean(errors.termsAndConditions)}
            {...register("termsAndConditions")}
          />
          {errors.termsAndConditions && (
            <span className="field-error" role="alert">
              {errors.termsAndConditions.message}
            </span>
          )}
        </label>

        <div className="modal-actions">
          <button type="button" className="btn btn-outline" disabled={busy} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy && <InlineSpinner />}
            {busy ? "Saving..." : "Update Lease Terms"}
          </button>
        </div>
      </form>
    </>
  );
};

export const LeaseAdminEditModal: React.FC<LeaseAdminEditModalProps> = ({
  open,
  lease,
  onClose,
}) => {
  const [busy, setBusy] = useState(false);

  return (
    <BaseModal
      open={open}
      title="Edit Lease Terms"
      subtitle={`${lease.property.address} · Lease #${lease.leaseId}`}
      titleId="admin-lease-edit-title"
      size="lg"
      busy={busy}
      onClose={onClose}
    >
      {open && (
        <LeaseAdminEditBody
          key={lease.leaseId}
          lease={lease}
          busy={busy}
          setBusy={setBusy}
          onClose={onClose}
        />
      )}
    </BaseModal>
  );
};
