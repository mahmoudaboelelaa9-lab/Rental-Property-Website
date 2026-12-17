import React, { useState } from "react";
import { Link } from "react-router-dom";
import { SubBanner } from "../../../components/banner/SubBanner";
import { StatCard } from "../../../components/card/StatCard";
import { PageSeo } from "../../../components/common/PageSeo";
import { Pagination } from "../../../components/common/Pagination";
import { Layout } from "../../../components/layout/Layout";
import { ConfirmModal } from "../../../components/modal/ConfirmModal";
import { LongSection } from "../../../components/section/LongSection";
import { QuickInfoSection } from "../../../components/section/QuickInfoSection";
import { useAuthQuery } from "../../../hooks/useAuthQuery";
import { LandlordReviewAPIs } from "../../../services/apis/landlord/LandlordReviewAPIs";
import type { TenantReviewItem } from "../../../types/dtos/ReviewDtos";
import { getErrorMessage } from "../../../utils/ErrorHandling";
import { formatDateTime } from "../../../utils/Formatter";
import { RateTenantModal } from "./RateTenantModal";
import styles from "./LandlordReviewsPage.module.css";

export const LandlordReviewsPage: React.FC = () => {
  const [propertyIdFilter, setPropertyIdFilter] = useState<string>("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [editingTenantReview, setEditingTenantReview] = useState<TenantReviewItem | null>(null);
  const [deleteTenantReview, setDeleteTenantReview] = useState<TenantReviewItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState("");
  const [success, setSuccess] = useState("");

  const { data, loading, error, refetch } = useAuthQuery(
    (signal) =>
      LandlordReviewAPIs.getDashboard(
        {
          propertyId: propertyIdFilter ? Number(propertyIdFilter) : undefined,
          page,
          pageSize,
        },
        signal
      ),
    [propertyIdFilter, page, pageSize]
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
    setSuccess("");
    try {
      await LandlordReviewAPIs.deleteTenantReview(deleteTenantReview.tenantId);
      setSuccess(`Deleted rating for tenant ${deleteTenantReview.tenantName}.`);
      setDeleteTenantReview(null);
      await refetch();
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
          primaryAction={{ label: "Refresh", onClick: () => void refetch() }}
        />
      }
    >
      <PageSeo
        title="Landlord Reviews & Tenant Ratings"
        description="View property reviews, direct landlord ratings, and tenant behavioral feedback."
      />

      {error && <div className="alert alert-error">{error}</div>}
      {actionError && <div className="alert alert-error">{actionError}</div>}
      {success && <div className="alert alert-success">{success}</div>}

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
        <StatCard
          label="Tenants Rated by Me"
          value={myTenantReviews.length}
        />
      </div>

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

            {loading ? (
              <p className={styles.emptyText}>Loading property reviews...</p>
            ) : propReviews.length === 0 ? (
              <p className={styles.emptyText}>No property reviews recorded yet.</p>
            ) : (
              <>
                <div className={styles.stackGap}>
                  {propReviews.map((r) => (
                    <article
                      key={`${r.propertyId}-${r.tenantId}`}
                      className={styles.reviewCard}
                    >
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
            {loading ? (
              <p className={styles.emptyText}>Loading landlord reviews...</p>
            ) : landlordReviews.length === 0 ? (
              <p className={styles.emptyText}>No direct landlord reviews yet.</p>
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
            {loading ? (
              <p className={styles.emptyText}>Loading your submitted tenant ratings...</p>
            ) : myTenantReviews.length === 0 ? (
              <p className={styles.emptyText}>
                You have not rated any tenants yet. Open your Tenants Directory to rate a tenant.
              </p>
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
          onSuccess={(msg) => {
            setSuccess(msg);
            void refetch();
          }}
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
