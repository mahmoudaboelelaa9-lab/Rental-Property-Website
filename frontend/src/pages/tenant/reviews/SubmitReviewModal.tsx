import React, { useEffect, useState } from "react";
import { TenantReviewAPIs } from "../../../services/apis/tenant/TenantReviewAPIs";
import type {
  LandlordReviewItem,
  PropertyReviewItem,
} from "../../../types/dtos/ReviewDtos";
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
  const [activeTab, setActiveTab] = useState<"property" | "landlord">(initialTab);
  const [propRate, setPropRate] = useState(5);
  const [propComment, setPropComment] = useState("");
  const [landlordRate, setLandlordRate] = useState(5);
  const [landlordComment, setLandlordComment] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setActiveTab(initialTab);
    setPropRate(existingPropertyReview?.rate ?? 5);
    setPropComment(existingPropertyReview?.comment ?? "");
    setLandlordRate(existingLandlordReview?.rate ?? 5);
    setLandlordComment(existingLandlordReview?.comment ?? "");
    setError("");
  }, [open, initialTab, existingPropertyReview, existingLandlordReview, propertyId, landlordId]);

  if (!open) return null;

  const isPropTab = activeTab === "property";
  const currentRate = isPropTab ? propRate : landlordRate;
  const currentComment = isPropTab ? propComment : landlordComment;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      if (isPropTab) {
        await TenantReviewAPIs.upsertPropertyReview({
          propertyId,
          rate: propRate,
          comment: propComment.trim() || null,
        });
        onSuccess?.(`Saved review for property "${propertyAddress}".`);
      } else {
        await TenantReviewAPIs.upsertLandlordReview({
          landlordId,
          rate: landlordRate,
          comment: landlordComment.trim() || null,
        });
        onSuccess?.(`Saved review for landlord ${landlordName}.`);
      }
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, "Failed to save review."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className={styles.backdrop}
      role="dialog"
      aria-modal="true"
      aria-labelledby="submit-review-modal-title"
      onClick={() => !saving && onClose()}
    >
      <div className={styles.dialog} onClick={(e) => e.stopPropagation()}>
        <div className={styles.header}>
          <div>
            <h3 id="submit-review-modal-title" className={styles.title}>
              Submit Rental Review
            </h3>
            <p className={styles.subtitle}>
              {propertyAddress} · Landlord: {landlordName}
            </p>
          </div>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            disabled={saving}
            onClick={onClose}
          >
            ✕
          </button>
        </div>

        <div className={styles.tabs} role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={isPropTab}
            className={`${styles.tabBtn} ${isPropTab ? styles.tabBtnActive : ""}`}
            onClick={() => {
              setActiveTab("property");
              setError("");
            }}
          >
            Rate Property
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={!isPropTab}
            className={`${styles.tabBtn} ${!isPropTab ? styles.tabBtnActive : ""}`}
            onClick={() => {
              setActiveTab("landlord");
              setError("");
            }}
          >
            Rate Landlord
          </button>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit} className={styles.form} noValidate>
          <div>
            <span style={{ fontSize: "0.88rem", fontWeight: 600 }}>
              {isPropTab
                ? `Rating for ${propertyAddress} (${currentRate}/5)`
                : `Rating for Landlord ${landlordName} (${currentRate}/5)`}
            </span>
            <div className={styles.starsRow}>
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  aria-label={`Rate ${star} out of 5`}
                  className={`${styles.starBtn} ${
                    star <= currentRate ? styles.starBtnActive : ""
                  }`}
                  onClick={() => (isPropTab ? setPropRate(star) : setLandlordRate(star))}
                >
                  ★
                </button>
              ))}
            </div>
          </div>

          <label>
            Review Comment (Optional)
            <textarea
              rows={4}
              maxLength={500}
              placeholder={
                isPropTab
                  ? "Share how the apartment condition, location, and amenities compared to expectations..."
                  : "Share your experience with the landlord's responsiveness and communication..."
              }
              value={currentComment}
              onChange={(e) =>
                isPropTab ? setPropComment(e.target.value) : setLandlordComment(e.target.value)
              }
            />
          </label>

          <div className={styles.actions}>
            <button
              type="button"
              className="btn btn-outline"
              disabled={saving}
              onClick={onClose}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving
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
      </div>
    </div>
  );
};
