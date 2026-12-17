import React, { useState } from "react";
import { Link } from "react-router-dom";
import { SubBanner } from "../../../components/banner/SubBanner";
import { StatCard } from "../../../components/card/StatCard";
import { EmptyState } from "../../../components/common/EmptyState";
import { ErrorState } from "../../../components/common/ErrorState";
import { PageSeo } from "../../../components/common/PageSeo";
import { Pagination } from "../../../components/common/Pagination";
import { Layout } from "../../../components/layout/Layout";
import { ConfirmModal } from "../../../components/modal/ConfirmModal";
import { LongSection } from "../../../components/section/LongSection";
import { QuickInfoSection } from "../../../components/section/QuickInfoSection";
import { CardGridSkeleton, StatCardSkeleton } from "../../../components/skeleton";
import { DEFAULT_PAGE_SIZE } from "../../../constants/pagination";
import { useAuthQuery } from "../../../hooks/useAuthQuery";
import { useToast } from "../../../hooks/useToast";
import { queryClient } from "../../../hooks/queryClient";
import { queryKeys } from "../../../hooks/queryKeys";
import { LandlordReviewAPIs } from "../../../services/apis/landlord/LandlordReviewAPIs";
import type { TenantReviewItem } from "../../../types/dtos/ReviewDtos";
import { getErrorMessage } from "../../../utils/ErrorHandling";
import { formatDateTime } from "../../../utils/Formatter";
import styles from "./LandlordReviewsPage.module.css";
import { RateTenantModal } from "./RateTenantModal";

export const LandlordReviewsPage: React.FC = () => {
  const toast = useToast();
  const [propertyIdFilter, setPropertyIdFilter] = useState<string>("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);

  const [editingTenantReview, setEditingTenantReview] = useState<TenantReviewItem | null>(null);
  const [deleteTenantReview, setDeleteTenantReview] = useState<TenantReviewItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState("");

  const { data, isPending, isFetching, isError, parsedError, refetch } = useAuthQuery(
    (signal) =>
      LandlordReviewAPIs.getDashboard(
        {
          propertyId: propertyIdFilter ? Number(propertyIdFilter) : undefined,
          page,
          pageSize,
        },
        signal
      ),
    queryKeys.reviews.landlordOverview({ propertyIdFilter, page, pageSize })
  );

  const propReviews = data?.propertyReviews?.items ?? [];
  const totalPropCount = data?.propertyReviews?.totalCount ?? 0;
  const landlordReviews = data?.landlordReviews ?? [];
  const myTenantReviews = data?.myTenantReviews ?? [];
  const properties = data?.properties ?? [];

  const handleConfirmDeleteTenantReview = async () => {
    if (!deleteTenantReview) return;
    setDeleting(true);
    setActionError("");
    try {
      await LandlordReviewAPIs.deleteTenantReview(deleteTenantReview.tenantId);
      toast.success(`Deleted rating for tenant ${deleteTenantReview.tenantName}.`);
      setDeleteTenantReview(null);
      await queryClient.invalidateQueries({ queryKey: queryKeys.reviews.all });
    } catch (err) {
      setActionError(getErrorMessage(err, "Failed to delete tenant rating."));
      setDeleteTenantReview(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Layout
      banner={
        <SubBanner
          title="Reviews & Tenant Ratings"
          subtitle="Monitor tenant feedback on your rental properties, your host rating, and ratings you left for tenants"
          primaryAction={{
            label: isFetching && !isPending ? "Refreshing..." : "Refresh",
            onClick: () => void refetch(),
          }}
        />
      }
    >
      <PageSeo
        title="Landlord Reviews & Tenant Ratings"
        description="View property reviews, direct landlord ratings, and tenant behavioral feedback."
      />

      {actionError && (
        <div className="alert alert-error" role="alert">
          {actionError}
        </div>
      )}

      {isPending ? (
        <StatCardSkeleton count={3} label="Loading review metrics..." />
      ) : (
        <div className="statsRow">
          <StatCard
            label="My Landlord Rating"
            value={
              data && data.landlordReviewCount > 0
                ? `★ ${data.landlordAvgRating.toFixed(2)}`
                : "No ratings"
            }
            subtitle={`${data?.landlordReviewCount ?? 0} direct reviews`}
            variant="primary"
          />
          <StatCard
            label="Portfolio Property Rating"
            value={
              data && data.totalPropertyReviewsCount > 0
                ? `★ ${data.overallPropertyAvgRating.toFixed(2)}`
                : "No ratings"
            }
            subtitle={`${data?.totalPropertyReviewsCount ?? 0} total property reviews`}
            variant="success"
          />
          <StatCard label="Tenants Rated by Me" value={myTenantReviews.length} />
        </div>
      )}

      <div className="contentGrid">
        <div className={styles.stackGap}>
          <LongSection
            title="Property Reviews Feed"
            subtitle="Reviews left by tenants who leased your properties"
          >
            <div className={styles.toolbar}>
              <select
                aria-label="Filter property reviews by property"
                className={styles.selectField}
                value={propertyIdFilter}
                onChange={(e) => {
                  setPage(1);
                  setPropertyIdFilter(e.target.value);
                }}
              >
                <option value="">All My Properties ({properties.length})</option>
                {properties.map((p) => (
                  <option key={p.propertyId} value={p.propertyId}>
                    {p.address} ({p.district}) — ★ {p.avgRating.toFixed(1)} ({p.reviewCount})
                  </option>
                ))}
              </select>
            </div>

            {isPending ? (
              <CardGridSkeleton count={3} variant="review" label="Loading property reviews..." />
            ) : isError ? (
              <ErrorState error={parsedError} onRetry={() => void refetch()} />
            ) : propReviews.length === 0 ? (
              <EmptyState
                title="No Property Reviews"
                description="No property reviews recorded yet."
              />
            ) : (
              <>
                <div className={styles.stackGap}>
                  {propReviews.map((r) => (
                    <article key={`${r.propertyId}-${r.tenantId}`} className={styles.reviewCard}>
                      <div className={styles.reviewTop}>
                        <div>
                          <Link to={`/properties/${r.propertyId}`}>
                            <strong>{r.propertyAddress}</strong>
                          </Link>
                          <div className="field-hint">
                            {r.district} · Reviewed by{" "}
                            <Link to={`/landlord/tenants/${r.tenantId}`}>{r.tenantName}</Link>
                          </div>
                        </div>
                        <div style={{ textAlign: "right" }}>
                          <span className={styles.reviewStars}>★ {r.rate} / 5</span>
                          <div className="field-hint">{formatDateTime(r.createdAt)}</div>
                        </div>
                      </div>
                      {r.comment && <p className={styles.reviewComment}>{r.comment}</p>}
                    </article>
                  ))}
                </div>

                <Pagination
                  page={data?.propertyReviews?.page ?? page}
                  totalPages={data?.propertyReviews?.totalPages ?? 1}
                  totalCount={totalPropCount}
                  pageSize={data?.propertyReviews?.pageSize ?? pageSize}
                  onPageChange={setPage}
                  onPageSizeChange={(nextSize) => {
                    setPage(1);
                    setPageSize(nextSize);
                  }}
                />
              </>
            )}
          </LongSection>

          <LongSection
            title="Direct Landlord Reviews"
            subtitle="Reviews tenants submitted directly about you as a landlord"
          >
            {isPending ? (
              <CardGridSkeleton count={2} variant="review" label="Loading landlord reviews..." />
            ) : isError ? (
              <ErrorState error={parsedError} onRetry={() => void refetch()} />
            ) : landlordReviews.length === 0 ? (
              <EmptyState
                title="No Direct Landlord Reviews"
                description="No direct landlord reviews yet."
              />
            ) : (
              <div className={styles.stackGap}>
                {landlordReviews.map((r) => (
                  <article key={`${r.tenantId}-${r.landlordId}`} className={styles.reviewCard}>
                    <div className={styles.reviewTop}>
                      <div>
                        <Link to={`/landlord/tenants/${r.tenantId}`}>
                          <strong>{r.tenantName}</strong>
                        </Link>
                        <div className="field-hint">{formatDateTime(r.createdAt)}</div>
                      </div>
                      <span className={styles.reviewStars}>★ {r.rate} / 5</span>
                    </div>
                    {r.comment && <p className={styles.reviewComment}>{r.comment}</p>}
                  </article>
                ))}
              </div>
            )}
          </LongSection>

          <LongSection
            title="Tenant Ratings I Submitted"
            subtitle="Behavioral and payment feedback you left for your current and past tenants"
          >
            {isPending ? (
              <CardGridSkeleton
                count={2}
                variant="review"
                label="Loading your submitted tenant ratings..."
              />
            ) : isError ? (
              <ErrorState error={parsedError} onRetry={() => void refetch()} />
            ) : myTenantReviews.length === 0 ? (
              <EmptyState
                title="No Submitted Tenant Ratings"
                description="You have not rated any tenants yet. Open your Tenants Directory to rate a tenant."
                actionLabel="Open Tenants Directory"
                actionTo="/landlord/tenants"
              />
            ) : (
              <div className={styles.stackGap}>
                {myTenantReviews.map((r) => (
                  <article key={`${r.landlordId}-${r.tenantId}`} className={styles.reviewCard}>
                    <div className={styles.reviewTop}>
                      <div>
                        <Link to={`/landlord/tenants/${r.tenantId}`}>
                          <strong>{r.tenantName}</strong>
                        </Link>
                        <div className="field-hint">{formatDateTime(r.createdAt)}</div>
                      </div>
                      <div className="action-row">
                        <span className={styles.reviewStars}>★ {r.rate} / 5</span>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => setEditingTenantReview(r)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => setDeleteTenantReview(r)}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                    {r.comment && <p className={styles.reviewComment}>{r.comment}</p>}
                  </article>
                ))}
              </div>
            )}
          </LongSection>
        </div>

        <QuickInfoSection
          title="Ratings Quick Links"
          items={[
            { label: "Rating Views", value: "vw_Landlord_Ratings & vw_Rental_Property_Ratings" },
            { label: "Rate a Tenant", value: "Available for any leased tenant in your directory" },
          ]}
          footer={
            <Link
              to="/landlord/tenants"
              className="btn btn-primary full-width"
              style={{ display: "block", textAlign: "center" }}
            >
              Open Tenants Directory
            </Link>
          }
        />
      </div>

      {editingTenantReview && (
        <RateTenantModal
          open
          tenantId={editingTenantReview.tenantId}
          tenantName={editingTenantReview.tenantName}
          existingReview={editingTenantReview}
          onSuccess={() => void refetch()}
          onClose={() => setEditingTenantReview(null)}
        />
      )}

      <ConfirmModal
        open={deleteTenantReview != null}
        title="Delete Tenant Rating"
        message={
          deleteTenantReview
            ? `Delete your rating for tenant ${deleteTenantReview.tenantName}?`
            : ""
        }
        confirmLabel="Delete Rating"
        variant="danger"
        busy={deleting}
        onConfirm={handleConfirmDeleteTenantReview}
        onCancel={() => setDeleteTenantReview(null)}
      />
    </Layout>
  );
};
