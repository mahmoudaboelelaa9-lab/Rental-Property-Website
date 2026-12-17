import React, { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { BaseModal } from "../../../components/modal/BaseModal";
import { InlineSpinner } from "../../../components/skeleton";
import { useToast } from "../../../hooks/useToast";
import { queryClient } from "../../../hooks/queryClient";
import { queryKeys } from "../../../hooks/queryKeys";
import { submitReviewSchema, type SubmitReviewValues } from "../../../schemas/reviewSchemas";
import { LandlordReviewAPIs } from "../../../services/apis/landlord/LandlordReviewAPIs";
import type { TenantReviewItem } from "../../../types/dtos/ReviewDtos";
import { getErrorMessage } from "../../../utils/ErrorHandling";
import styles from "./RateTenantModal.module.css";

interface RateTenantModalProps {
  open: boolean;
  tenantId: number;
  tenantName: string;
  existingReview?: TenantReviewItem | null;
  onSuccess?: (message: string) => void;
  onClose: () => void;
}

export const RateTenantModal: React.FC<RateTenantModalProps> = ({
  open,
  tenantId,
  tenantName,
  existingReview = null,
  onSuccess,
  onClose,
}) => {
  const toast = useToast();
  const [serverError, setServerError] = useState("");

  const {
    register,
    control,
    handleSubmit,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<SubmitReviewValues>({
    resolver: zodResolver(submitReviewSchema),
    defaultValues: {
      rate: existingReview?.rate ?? 5,
      comment: existingReview?.comment ?? "",
    },
  });

  useEffect(() => {
    if (!open) return;
    reset({
      rate: existingReview?.rate ?? 5,
      comment: existingReview?.comment ?? "",
    });
  }, [open, tenantId, existingReview, reset]);

  const rate = useWatch({ control, name: "rate" });

  const onSubmit = async (values: SubmitReviewValues) => {
    setServerError("");
    try {
      await LandlordReviewAPIs.upsertTenantReview({
        tenantId,
        rate: values.rate,
        comment: values.comment?.trim() || null,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.reviews.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.tenants.all }),
      ]);
      const msg = `Saved tenant rating for ${tenantName}.`;
      toast.success(msg);
      onSuccess?.(msg);
      onClose();
    } catch (err) {
      setServerError(getErrorMessage(err, "Failed to save tenant review."));
    }
  };

  return (
    <BaseModal
      open={open}
      title={existingReview ? "Update Tenant Rating" : "Rate Tenant"}
      subtitle={`Tenant: ${tenantName}`}
      titleId="rate-tenant-modal-title"
      busy={isSubmitting}
      showCloseButton
      onClose={onClose}
    >
      {serverError && (
        <div className="alert alert-error" role="alert">
          {serverError}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className={styles.form} noValidate>
        <div>
          <span style={{ fontSize: "0.88rem", fontWeight: 600 }}>Tenant Rating ({rate}/5)</span>
          <div className={styles.starsRow}>
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                aria-label={`Rate ${star} out of 5`}
                className={`${styles.starBtn} ${star <= rate ? styles.starBtnActive : ""}`}
                onClick={() => setValue("rate", star, { shouldValidate: true })}
              >
                ★
              </button>
            ))}
          </div>
          {errors.rate && (
            <span className="field-error" role="alert">
              {errors.rate.message}
            </span>
          )}
        </div>

        <label htmlFor="rate-tenant-comment">
          Behavioral & Rent Feedback (Optional)
          <textarea
            id="rate-tenant-comment"
            rows={4}
            maxLength={500}
            placeholder="Comment on on-time rent payments, property care, and communication..."
            aria-invalid={Boolean(errors.comment)}
            {...register("comment")}
          />
          {errors.comment && (
            <span className="field-error" role="alert">
              {errors.comment.message}
            </span>
          )}
        </label>

        <div className={styles.actions}>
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
            {isSubmitting ? "Saving..." : existingReview ? "Update Rating" : "Submit Rating"}
          </button>
        </div>
      </form>
    </BaseModal>
  );
};
