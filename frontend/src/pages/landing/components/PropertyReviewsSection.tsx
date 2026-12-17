import React, { useState } from "react";
import { Link } from "react-router-dom";
import { EmptyState } from "../../../components/common/EmptyState";
import { ErrorState } from "../../../components/common/ErrorState";
import { Pagination } from "../../../components/common/Pagination";
import { CardGridSkeleton } from "../../../components/skeleton";
import { ROUTES } from "../../../constants/routes";
import { useAuthQuery } from "../../../hooks/useAuthQuery";
import { queryKeys } from "../../../hooks/queryKeys";
import { PropertyAPIs } from "../../../services/apis/shared/PropertyAPIs";
import { formatDateTime } from "../../../utils/Formatter";

interface PropertyReviewsSectionProps {
  propertyId: number;
  fallbackCount: number;
  isTenant: boolean;
}

export const PropertyReviewsSection: React.FC<PropertyReviewsSectionProps> = ({
  propertyId,
  fallbackCount,
  isTenant,
}) => {
  const [reviewsPage, setReviewsPage] = useState(1);

  const { data, isPending, isError, error, refetch } = useAuthQuery(
    (signal) =>
      PropertyAPIs.getPropertyReviews(propertyId, { page: reviewsPage, pageSize: 5 }, signal),
    queryKeys.properties.reviews(propertyId, reviewsPage),
    { requireAuth: false }
  );

  return (
    <div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "0.5rem",
          marginBottom: "0.75rem",
        }}
      >
        <h3 style={{ margin: 0 }}>
          Verified Tenant Reviews ({data?.reviewCount ?? fallbackCount})
        </h3>
        {isTenant && (
          <Link to={ROUTES.TENANT.REVIEWS} className="btn btn-outline btn-sm">
            Manage My Reviews →
          </Link>
        )}
      </div>

      {isPending && !data ? (
        <CardGridSkeleton count={2} variant="review" label="Loading property reviews..." />
      ) : isError && !data ? (
        <ErrorState
          error={error}
          fallbackMessage="Unable to load tenant reviews right now."
          onRetry={refetch}
        />
      ) : !data || data.reviews.items.length === 0 ? (
        <EmptyState
          title="No reviews yet"
          description="No tenant reviews have been submitted for this property yet."
        />
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
          {data.reviews.items.map((rev) => (
            <div
              key={`${rev.propertyId}-${rev.tenantId}`}
              style={{
                padding: "0.85rem 1rem",
                border: "1px solid var(--border-color)",
                borderRadius: "10px",
                background: "var(--surface-muted-color)",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: "0.5rem",
                  flexWrap: "wrap",
                }}
              >
                <strong>{rev.tenantName}</strong>
                <span style={{ color: "var(--star-color)", fontWeight: 700 }}>
                  ★ {rev.rate} / 5{" "}
                  <span className="field-hint" style={{ fontWeight: 400 }}>
                    · {formatDateTime(rev.createdAt)}
                  </span>
                </span>
              </div>
              {rev.comment && (
                <p style={{ margin: "0.4rem 0 0", fontSize: "0.92rem" }}>{rev.comment}</p>
              )}
            </div>
          ))}

          {data.reviews.totalPages > 1 && (
            <Pagination
              page={data.reviews.page}
              totalPages={data.reviews.totalPages}
              totalCount={data.reviews.totalCount}
              pageSize={data.reviews.pageSize}
              pageSizeOptions={[5]}
              onPageChange={setReviewsPage}
            />
          )}
        </div>
      )}
    </div>
  );
};
