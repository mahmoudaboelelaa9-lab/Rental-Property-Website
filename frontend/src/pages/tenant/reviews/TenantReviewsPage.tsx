import React, { useState } from "react";
import { Link } from "react-router-dom";
import { SubBanner } from "../../../components/banner/SubBanner";
import { StatCard } from "../../../components/card/StatCard";
import { PageSeo } from "../../../components/common/PageSeo";
import { Layout } from "../../../components/layout/Layout";
import { ConfirmModal } from "../../../components/modal/ConfirmModal";
import { LongSection } from "../../../components/section/LongSection";
import { QuickInfoSection } from "../../../components/section/QuickInfoSection";
import { useAuthQuery } from "../../../hooks/useAuthQuery";
import { TenantReviewAPIs } from "../../../services/apis/tenant/TenantReviewAPIs";
import type {
  EligibleLandlordReviewTarget,
  EligiblePropertyReviewTarget,
} from "../../../types/dtos/ReviewDtos";
import { getErrorMessage } from "../../../utils/ErrorHandling";
import { formatDateTime } from "../../../utils/Formatter";
import { SubmitReviewModal } from "./SubmitReviewModal";
import styles from "./TenantReviewsPage.module.css";

interface ModalContext {
  propertyId: number;
  propertyAddress: string;
  landlordId: number;
  landlordName: string;
  initialTab: "property" | "landlord";
}

type DeleteTarget =
  | { kind: "property"; id: number; label: string }
  | { kind: "landlord"; id: number; label: string };

export const TenantReviewsPage: React.FC = () => {
  const [modalCtx, setModalCtx] = useState<ModalContext | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState("");
  const [success, setSuccess] = useState("");

  const { data, loading, error, refetch } = useAuthQuery(
    (signal) => TenantReviewAPIs.getMyOverview(signal),
    []
  );

  const eligibleProperties = data?.eligibleProperties ?? [];
  const eligibleLandlords = data?.eligibleLandlords ?? [];
  const propertyReviews = data?.propertyReviews ?? [];
  const landlordReviews = data?.landlordReviews ?? [];

  const openForProperty = (target: EligiblePropertyReviewTarget) => {
    setActionError("");
    setSuccess("");
    setModalCtx({
      propertyId: target.propertyId,
      propertyAddress: target.propertyAddress,
      landlordId: target.landlordId,
      landlordName: target.landlordName,
      initialTab: "property",
    });
  };

  const openForLandlord = (target: EligibleLandlordReviewTarget) => {
    setActionError("");
    setSuccess("");
    const matchingProp = eligibleProperties.find((p) => p.landlordId === target.landlordId);
    setModalCtx({
      propertyId: matchingProp?.propertyId ?? eligibleProperties[0]?.propertyId ?? 0,
      propertyAddress: matchingProp?.propertyAddress ?? "Rented Property",
      landlordId: target.landlordId,
      landlordName: target.landlordName,
      initialTab: "landlord",
    });
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setActionError("");
    setSuccess("");
    try {
      if (deleteTarget.kind === "property") {
        await TenantReviewAPIs.deletePropertyReview(deleteTarget.id);
        setSuccess(`Deleted review for property "${deleteTarget.label}".`);
      } else {
        await TenantReviewAPIs.deleteLandlordReview(deleteTarget.id);
        setSuccess(`Deleted review for landlord ${deleteTarget.label}.`);
      }
      setDeleteTarget(null);
      await refetch();
    } catch (err) {
      setActionError(getErrorMessage(err, "Failed to delete review."));
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const modalExistingProp = modalCtx
    ? propertyReviews.find((r) => r.propertyId === modalCtx.propertyId) ?? null
    : null;
  const modalExistingLandlord = modalCtx
    ? landlordReviews.find((r) => r.landlordId === modalCtx.landlordId) ?? null
    : null;

  return (
    <Layout
      banner={
        <SubBanner
          title="My Reviews & Ratings"
          subtitle="Rate properties you have leased and the landlords who hosted your tenancy"
          primaryAction={{ label: "Refresh", onClick: () => void refetch() }}
        />
      }
    >
      <PageSeo
        title="My Reviews & Ratings"
        description="Submit, edit, or remove your property and landlord reviews from your rental leases."
      />

      {error && <div className="alert alert-error">{error}</div>}
      {actionError && <div className="alert alert-error">{actionError}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <div className="statsRow">
        <StatCard label="Eligible Properties" value={eligibleProperties.length} variant="primary" />
        <StatCard label="Property Reviews Submitted" value={propertyReviews.length} variant="success" />
        <StatCard label="Eligible Landlords" value={eligibleLandlords.length} />
        <StatCard label="Landlord Reviews Submitted" value={landlordReviews.length} variant="success" />
      </div>

      <div className="contentGrid">
        <div className={styles.stackGap}>
          <LongSection
            title="Properties From Your Leases"
            subtitle="Only properties you have leased can be reviewed"
          >
            {loading ? (
              <p className={styles.emptyText}>Loading eligible properties...</p>
            ) : eligibleProperties.length === 0 ? (
              <p className={styles.emptyText}>
                You do not have any lease contracts yet. Apply for a property to unlock property
                reviews.
              </p>
            ) : (
              <div className={styles.targetList}>
                {eligibleProperties.map((prop) => (
                  <div key={prop.propertyId} className={styles.targetCard}>
                    <div className={styles.targetMeta}>
                      <h4>
                        <Link to={`/properties/${prop.propertyId}`}>{prop.propertyAddress}</Link>
                      </h4>
                      <p className={styles.targetSub}>
                        {prop.district} · Landlord: {prop.landlordName}
                      </p>
                      {prop.existingReview && (
                        <div className={styles.reviewQuote}>
                          <strong>★ {prop.existingReview.rate}/5</strong> ·{" "}
                          <span className="field-hint">
                            Updated {formatDateTime(prop.existingReview.createdAt)}
                          </span>
                          {prop.existingReview.comment && (
                            <p style={{ margin: "0.25rem 0 0" }}>{prop.existingReview.comment}</p>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="action-row">
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => openForProperty(prop)}
                      >
                        {prop.existingReview ? "Edit Review" : "Rate Property"}
                      </button>
                      {prop.existingReview && (
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() =>
                            setDeleteTarget({
                              kind: "property",
                              id: prop.propertyId,
                              label: prop.propertyAddress,
                            })
                          }
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </LongSection>

          <LongSection
            title="Landlords From Your Leases"
            subtitle="Rate communication, responsiveness, and lease transparency"
          >
            {loading ? (
              <p className={styles.emptyText}>Loading eligible landlords...</p>
            ) : eligibleLandlords.length === 0 ? (
              <p className={styles.emptyText}>No landlords found from your leases yet.</p>
            ) : (
              <div className={styles.targetList}>
                {eligibleLandlords.map((l) => (
                  <div key={l.landlordId} className={styles.targetCard}>
                    <div className={styles.targetMeta}>
                      <h4>
                        <Link to={`/users/${l.landlordId}`}>{l.landlordName}</Link>
                      </h4>
                      <p className={styles.targetSub}>@{l.landlordUserName}</p>
                      {l.existingReview && (
                        <div className={styles.reviewQuote}>
                          <strong>★ {l.existingReview.rate}/5</strong> ·{" "}
                          <span className="field-hint">
                            Updated {formatDateTime(l.existingReview.createdAt)}
                          </span>
                          {l.existingReview.comment && (
                            <p style={{ margin: "0.25rem 0 0" }}>{l.existingReview.comment}</p>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="action-row">
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => openForLandlord(l)}
                      >
                        {l.existingReview ? "Edit Rating" : "Rate Landlord"}
                      </button>
                      {l.existingReview && (
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() =>
                            setDeleteTarget({
                              kind: "landlord",
                              id: l.landlordId,
                              label: l.landlordName,
                            })
                          }
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </LongSection>
        </div>

        <QuickInfoSection
          title="Review Guidelines"
          items={[
            { label: "Eligibility", value: "Verified lease contract required" },
            { label: "Rating Scale", value: "1 to 5 Stars (Whole numbers)" },
            { label: "Updates", value: "You can edit or delete your own reviews anytime" },
          ]}
          footer={
            <Link to="/leases" className="btn btn-outline full-width" style={{ display: "block", textAlign: "center" }}>
              View My Leases
            </Link>
          }
        />
      </div>

      {modalCtx && (
        <SubmitReviewModal
          open
          propertyId={modalCtx.propertyId}
          propertyAddress={modalCtx.propertyAddress}
          landlordId={modalCtx.landlordId}
          landlordName={modalCtx.landlordName}
          initialTab={modalCtx.initialTab}
          existingPropertyReview={modalExistingProp}
          existingLandlordReview={modalExistingLandlord}
          onSuccess={(msg) => {
            setSuccess(msg);
            void refetch();
          }}
          onClose={() => setModalCtx(null)}
        />
      )}

      <ConfirmModal
        open={deleteTarget != null}
        title="Delete Review"
        message={
          deleteTarget
            ? `Permanently delete your review for "${deleteTarget.label}"?`
            : ""
        }
        confirmLabel="Delete Review"
        variant="danger"
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </Layout>
  );
};
