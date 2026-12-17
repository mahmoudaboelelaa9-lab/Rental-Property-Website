import React, { useState } from "react";
import { Link } from "react-router-dom";
import { SubBanner } from "../../../components/banner/SubBanner";
import { StatCard } from "../../../components/card/StatCard";
import { EmptyState } from "../../../components/common/EmptyState";
import { ErrorState } from "../../../components/common/ErrorState";
import { PageSeo } from "../../../components/common/PageSeo";
import { Layout } from "../../../components/layout/Layout";
import { ConfirmModal } from "../../../components/modal/ConfirmModal";
import { LongSection } from "../../../components/section/LongSection";
import { QuickInfoSection } from "../../../components/section/QuickInfoSection";
import { CardGridSkeleton, StatCardSkeleton } from "../../../components/skeleton";
import { useAuthQuery } from "../../../hooks/useAuthQuery";
import { useToast } from "../../../hooks/useToast";
import { queryClient } from "../../../hooks/queryClient";
import { queryKeys } from "../../../hooks/queryKeys";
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
  { kind: "property"; id: number; label: string } | { kind: "landlord"; id: number; label: string };

export const TenantReviewsPage: React.FC = () => {
  const toast = useToast();
  const [modalCtx, setModalCtx] = useState<ModalContext | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState("");

  const { data, isPending, isFetching, isError, parsedError, refetch } = useAuthQuery(
    (signal) => TenantReviewAPIs.getMyOverview(signal),
    queryKeys.reviews.tenantMine()
  );

  const eligibleProperties = data?.eligibleProperties ?? [];
  const eligibleLandlords = data?.eligibleLandlords ?? [];
  const propertyReviews = data?.propertyReviews ?? [];
  const landlordReviews = data?.landlordReviews ?? [];

  const openForProperty = (target: EligiblePropertyReviewTarget) => {
    setActionError("");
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
    try {
      if (deleteTarget.kind === "property") {
        await TenantReviewAPIs.deletePropertyReview(deleteTarget.id);
        toast.success(`Deleted review for property "${deleteTarget.label}".`);
      } else {
        await TenantReviewAPIs.deleteLandlordReview(deleteTarget.id);
        toast.success(`Deleted review for landlord ${deleteTarget.label}.`);
      }
      setDeleteTarget(null);
      await queryClient.invalidateQueries({ queryKey: queryKeys.reviews.all });
    } catch (err) {
      setActionError(getErrorMessage(err, "Failed to delete review."));
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const modalExistingProp = modalCtx
    ? (propertyReviews.find((r) => r.propertyId === modalCtx.propertyId) ?? null)
    : null;
  const modalExistingLandlord = modalCtx
    ? (landlordReviews.find((r) => r.landlordId === modalCtx.landlordId) ?? null)
    : null;

  return (
    <Layout
      banner={
        <SubBanner
          title="My Reviews & Ratings"
          subtitle="Rate properties you have leased and the landlords who hosted your tenancy"
          primaryAction={{
            label: isFetching && !isPending ? "Refreshing..." : "Refresh",
            onClick: () => void refetch(),
          }}
        />
      }
    >
      <PageSeo
        title="My Reviews & Ratings"
        description="Submit, edit, or remove your property and landlord reviews from your rental leases."
      />

      {actionError && (
        <div className="alert alert-error" role="alert">
          {actionError}
        </div>
      )}

      {isPending ? (
        <StatCardSkeleton count={4} label="Loading review metrics..." />
      ) : (
        <div className="statsRow">
          <StatCard
            label="Eligible Properties"
            value={eligibleProperties.length}
            variant="primary"
          />
          <StatCard
            label="Property Reviews Submitted"
            value={propertyReviews.length}
            variant="success"
          />
          <StatCard label="Eligible Landlords" value={eligibleLandlords.length} />
          <StatCard
            label="Landlord Reviews Submitted"
            value={landlordReviews.length}
            variant="success"
          />
        </div>
      )}

      <div className="contentGrid">
        <div className={styles.stackGap}>
          <LongSection
            title="Properties From Your Leases"
            subtitle="Only properties you have leased can be reviewed"
          >
            {isPending ? (
              <CardGridSkeleton count={3} variant="review" label="Loading eligible properties..." />
            ) : isError ? (
              <ErrorState error={parsedError} onRetry={() => void refetch()} />
            ) : eligibleProperties.length === 0 ? (
              <EmptyState
                title="No Eligible Properties"
                description="You do not have any lease contracts yet. Apply for a property to unlock property reviews."
                actionLabel="Browse Properties"
                actionTo="/properties"
              />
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
            {isPending ? (
              <CardGridSkeleton count={2} variant="review" label="Loading eligible landlords..." />
            ) : isError ? (
              <ErrorState error={parsedError} onRetry={() => void refetch()} />
            ) : eligibleLandlords.length === 0 ? (
              <EmptyState
                title="No Eligible Landlords"
                description="No landlords found from your leases yet."
              />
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
            <Link
              to="/leases"
              className="btn btn-outline full-width"
              style={{ display: "block", textAlign: "center" }}
            >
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
          onSuccess={() => void refetch()}
          onClose={() => setModalCtx(null)}
        />
      )}

      <ConfirmModal
        open={deleteTarget != null}
        title="Delete Review"
        message={deleteTarget ? `Permanently delete your review for "${deleteTarget.label}"?` : ""}
        confirmLabel="Delete Review"
        variant="danger"
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </Layout>
  );
};
