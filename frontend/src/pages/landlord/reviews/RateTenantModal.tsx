import React, { useEffect, useState } from "react";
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
  const [rate, setRate] = useState(5);
  const [comment, setComment] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setRate(existingReview?.rate ?? 5);
    setComment(existingReview?.comment ?? "");
    setError("");
  }, [open, tenantId, existingReview]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      await LandlordReviewAPIs.upsertTenantReview({
        tenantId,
        rate,
        comment: comment.trim() || null,
      });
      onSuccess?.(`Saved tenant rating for ${tenantName}.`);
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, "Failed to save tenant review."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className={styles.backdrop}
      role="dialog"
      aria-modal="true"
      aria-labelledby="rate-tenant-modal-title"
      onClick={() => !saving && onClose()}
    >
      <div className={styles.dialog} onClick={(e) => e.stopPropagation()}>
        <div className={styles.header}>
          <div>
            <h3 id="rate-tenant-modal-title" className={styles.title}>
              {existingReview ? "Update Tenant Rating" : "Rate Tenant"}
            </h3>
            <p className={styles.subtitle}>Tenant: {tenantName}</p>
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

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit} className={styles.form} noValidate>
          <div>
            <span style={{ fontSize: "0.88rem", fontWeight: 600 }}>
              Tenant Rating ({rate}/5)
            </span>
            <div className={styles.starsRow}>
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  aria-label={`Rate ${star} out of 5`}
                  className={`${styles.starBtn} ${
                    star <= rate ? styles.starBtnActive : ""
                  }`}
                  onClick={() => setRate(star)}
                >
                  ★
                </button>
              ))}
            </div>
          </div>

          <label>
            Behavioral & Rent Feedback (Optional)
            <textarea
              rows={4}
              maxLength={500}
              placeholder="Comment on on-time rent payments, property care, and communication..."
              value={comment}
              onChange={(e) => setComment(e.target.value)}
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
              {saving ? "Saving..." : existingReview ? "Update Rating" : "Submit Rating"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
