import React, { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { BaseModal } from "../../../components/modal/BaseModal";
import { InlineSpinner } from "../../../components/skeleton";
import { useToast } from "../../../hooks/useToast";
import { queryClient } from "../../../hooks/queryClient";
import { queryKeys } from "../../../hooks/queryKeys";
import { submitReviewSchema, type SubmitReviewValues } from "../../../schemas/reviewSchemas";
import { TenantReviewAPIs } from "../../../services/apis/tenant/TenantReviewAPIs";
import type { LandlordReviewItem, PropertyReviewItem } from "../../../types/dtos/ReviewDtos";
import { getErrorMessage } from "../../../utils/ErrorHandling";
import styles from "./SubmitReviewModal.module.css";

interface SubmitReviewModalProps {
  open: boolean;
  propertyId: number;
  propertyAddress: string;
  landlordId: number;
  landlordName: string;
  initialTab?: "property" | "landlord";
  existingPropertyReview?: PropertyReviewItem | null;
  existingLandlordReview?: LandlordReviewItem | null;
  onSuccess?: (message: string) => void;
  onClose: () => void;
}

export const SubmitReviewModal: React.FC<SubmitReviewModalProps> = ({
  open,
  propertyId,
  propertyAddress,
  landlordId,
  landlordName,
  initialTab = "property",
  existingPropertyReview = null,
  existingLandlordReview = null,
  onSuccess,
  onClose,
}) => {
  const toast = useToast();
  const [activeTab, setActiveTab] = useState<"property" | "landlord">(initialTab);
  const [serverError, setServerError] = useState("");

  const isPropTab = activeTab === "property";
  const currentExisting = isPropTab ? existingPropertyReview : existingLandlordReview;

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
      rate: currentExisting?.rate ?? 5,
      comment: currentExisting?.comment ?? "",
    },
  });

  useEffect(() => {
    if (!open) return;
    const target = activeTab === "property" ? existingPropertyReview : existingLandlordReview;
    reset({
      rate: target?.rate ?? 5,
      comment: target?.comment ?? "",
    });
  }, [open, activeTab, existingPropertyReview, existingLandlordReview, reset]);

  const rate = useWatch({ control, name: "rate" });

  const onSubmit = async (values: SubmitReviewValues) => {
    setServerError("");
    try {
      if (isPropTab) {
        await TenantReviewAPIs.upsertPropertyReview({
          propertyId,
          rate: values.rate,
          comment: values.comment?.trim() || null,
        });
        const msg = `Saved review for property "${propertyAddress}".`;
        toast.success(msg);
        onSuccess?.(msg);
      } else {
        await TenantReviewAPIs.upsertLandlordReview({
          landlordId,
          rate: values.rate,
          comment: values.comment?.trim() || null,
        });
        const msg = `Saved review for landlord ${landlordName}.`;
        toast.success(msg);
        onSuccess?.(msg);
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.reviews.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.properties.all }),
      ]);
      onClose();
    } catch (err) {
      setServerError(getErrorMessage(err, "Failed to save review."));
    }
  };

  return (
    <BaseModal
      open={open}
      title="Submit Rental Review"
      subtitle={`${propertyAddress} · Landlord: ${landlordName}`}
      titleId="submit-review-modal-title"
      busy={isSubmitting}
      showCloseButton
      onClose={onClose}
    >
      <div className={styles.tabs} role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={isPropTab}
          className={`${styles.tabBtn} ${isPropTab ? styles.tabBtnActive : ""}`}
          onClick={() => setActiveTab("property")}
        >
          Rate Property
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={!isPropTab}
          className={`${styles.tabBtn} ${!isPropTab ? styles.tabBtnActive : ""}`}
          onClick={() => setActiveTab("landlord")}
        >
          Rate Landlord
        </button>
      </div>

      {serverError && (
        <div className="alert alert-error" role="alert">
          {serverError}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className={styles.form} noValidate>
        <div>
          <span style={{ fontSize: "0.88rem", fontWeight: 600 }}>
            {isPropTab
              ? `Rating for ${propertyAddress} (${rate}/5)`
              : `Rating for Landlord ${landlordName} (${rate}/5)`}
          </span>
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

        <label htmlFor="submit-review-comment">
          Review Comment (Optional)
          <textarea
            id="submit-review-comment"
            rows={4}
            maxLength={500}
            placeholder={
              isPropTab
                ? "Share how the apartment condition, location, and amenities compared to expectations..."
                : "Share your experience with the landlord's responsiveness and communication..."
            }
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
            {isSubmitting
              ? "Saving..."
              : isPropTab
                ? existingPropertyReview
                  ? "Update Property Review"
                  : "Submit Property Review"
                : existingLandlordReview
                  ? "Update Landlord Review"
                  : "Submit Landlord Review"}
          </button>
        </div>
      </form>
    </BaseModal>
  );
};
