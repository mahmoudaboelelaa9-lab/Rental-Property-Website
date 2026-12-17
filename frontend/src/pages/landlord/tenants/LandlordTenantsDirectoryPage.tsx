import React, { useState } from "react";
import { Link } from "react-router-dom";
import { SubBanner } from "../../../components/banner/SubBanner";
import { StatCard } from "../../../components/card/StatCard";
import { EmptyState } from "../../../components/common/EmptyState";
import { ErrorState } from "../../../components/common/ErrorState";
import { PageSeo } from "../../../components/common/PageSeo";
import { Pagination } from "../../../components/common/Pagination";
import { Layout } from "../../../components/layout/Layout";
import { LongSection } from "../../../components/section/LongSection";
import { QuickInfoSection } from "../../../components/section/QuickInfoSection";
import { StatCardSkeleton, TableSkeleton } from "../../../components/skeleton";
import { StatusBadge } from "../../../components/StatusBadge";
import { DEFAULT_ADMIN_PAGE_SIZE } from "../../../constants/pagination";
import { useAuthQuery } from "../../../hooks/useAuthQuery";
import { queryKeys } from "../../../hooks/queryKeys";
import { LandlordReviewAPIs } from "../../../services/apis/landlord/LandlordReviewAPIs";
import { LandlordTenantAPIs } from "../../../services/apis/landlord/LandlordTenantAPIs";
import type { TenantReviewItem } from "../../../types/dtos/ReviewDtos";
import type {
  LandlordTenantDirectoryItem,
  TenantDirectoryFilter,
} from "../../../types/dtos/TenantDirectoryDtos";
import { getErrorMessage } from "../../../utils/ErrorHandling";
import { formatDate } from "../../../utils/Formatter";
import { RateTenantModal } from "../reviews/RateTenantModal";
import styles from "./LandlordTenantsDirectoryPage.module.css";

export const LandlordTenantsDirectoryPage: React.FC = () => {
  const [filter, setFilter] = useState<TenantDirectoryFilter>("all");
  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_ADMIN_PAGE_SIZE);

  const [ratingTarget, setRatingTarget] = useState<LandlordTenantDirectoryItem | null>(null);
  const [existingReview, setExistingReview] = useState<TenantReviewItem | null>(null);
  const [loadingModal, setLoadingModal] = useState(false);
  const [actionError, setActionError] = useState("");

  const { data, isPending, isFetching, isError, parsedError, refetch } = useAuthQuery(
    (signal) =>
      LandlordTenantAPIs.getTenants(
        {
          filter,
          search: appliedSearch || undefined,
          page,
          pageSize,
        },
        signal
      ),
    queryKeys.tenants.landlordDirectory({ filter, appliedSearch, page, pageSize })
  );

  const items = data?.items ?? [];
  const totalCount = data?.totalCount ?? 0;
  const currentOnPage = items.filter((t) => t.isCurrentTenant).length;
  const pastOnPage = items.filter((t) => !t.isCurrentTenant).length;

  const handleOpenRateModal = async (tenant: LandlordTenantDirectoryItem) => {
    setActionError("");
    setLoadingModal(true);
    try {
      const summary = await LandlordReviewAPIs.getTenantReviews(tenant.tenantId, {
        page: 1,
        pageSize: 1,
      });
      setExistingReview(summary.myReview ?? null);
      setRatingTarget(tenant);
    } catch (err) {
      setActionError(getErrorMessage(err, "Failed to load your existing rating for this tenant."));
    } finally {
      setLoadingModal(false);
    }
  };

  return (
    <Layout
      banner={
        <SubBanner
          title="My Tenants Directory"
          subtitle="Browse current and past tenants across your rental portfolio, inspect lease history, and submit ratings"
          primaryAction={{
            label: isFetching && !isPending ? "Refreshing..." : "Refresh",
            onClick: () => void refetch(),
          }}
        />
      }
    >
      <PageSeo
        title="My Tenants Directory"
        description="View current and past tenants across your properties, lease statuses, and tenant ratings."
      />

      {actionError && (
        <div className="alert alert-error" role="alert">
          {actionError}
        </div>
      )}

      {isPending ? (
        <StatCardSkeleton count={3} label="Loading tenants summary..." />
      ) : (
        <div className="statsRow">
          <StatCard label="Total Matching Tenants" value={totalCount} variant="primary" />
          <StatCard label="Current Tenants (Page)" value={currentOnPage} variant="success" />
          <StatCard label="Past Tenants (Page)" value={pastOnPage} />
        </div>
      )}

      <div className="contentGrid">
        <LongSection
          title="Tenants Across Your Properties"
          subtitle="Strictly scoped to leases on properties you own"
        >
          <div className={styles.toolbar}>
            <div className={styles.filterPills} role="group" aria-label="Tenant status filter">
              {(["all", "current", "past"] as TenantDirectoryFilter[]).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  className={`${styles.pillBtn} ${filter === opt ? styles.pillBtnActive : ""}`}
                  onClick={() => {
                    setPage(1);
                    setFilter(opt);
                  }}
                >
                  {opt === "all"
                    ? "All Tenants"
                    : opt === "current"
                      ? "Current Tenants"
                      : "Past Tenants"}
                </button>
              ))}
            </div>

            <form
              style={{ display: "flex", gap: "0.5rem", flex: "1 1 260px" }}
              onSubmit={(e) => {
                e.preventDefault();
                setPage(1);
                setAppliedSearch(searchInput.trim());
              }}
            >
              <input
                type="text"
                aria-label="Search tenants directory"
                className={styles.searchInput}
                placeholder="Search name, username, email, or property..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
              />
              <button type="submit" className="btn btn-primary">
                Search
              </button>
            </form>
          </div>

          {isPending ? (
            <TableSkeleton rows={6} columns={8} label="Loading tenants directory..." />
          ) : isError ? (
            <ErrorState error={parsedError} onRetry={() => void refetch()} />
          ) : items.length === 0 ? (
            <EmptyState
              title="No Tenants Found"
              description="No tenants match your current filters."
            />
          ) : (
            <>
              <div className={styles.tableWrap}>
                <table>
                  <thead>
                    <tr>
                      <th>Tenant</th>
                      <th>Latest Property</th>
                      <th>Leases</th>
                      <th>Latest Period</th>
                      <th>Platform Rating</th>
                      <th>My Rating</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((t) => (
                      <tr key={t.tenantId}>
                        <td>
                          <Link to={`/landlord/tenants/${t.tenantId}`}>
                            <strong>{t.fullName}</strong>
                          </Link>
                          <div className="field-hint">
                            @{t.userName} · {t.email}
                          </div>
                          {t.phone && <div className="field-hint">{t.phone}</div>}
                        </td>
                        <td>
                          <div>{t.latestPropertyAddress || "—"}</div>
                          {t.latestPropertyDistrict && (
                            <div className="field-hint">{t.latestPropertyDistrict}</div>
                          )}
                        </td>
                        <td>
                          {t.totalLeases} ({t.activeLeases} active)
                        </td>
                        <td>
                          {formatDate(t.latestLeaseStartDate)} → {formatDate(t.latestLeaseEndDate)}
                        </td>
                        <td>
                          <span className="rating-pill">
                            ★ {t.avgRating.toFixed(1)} ({t.reviewCount})
                          </span>
                        </td>
                        <td>{t.myRating != null ? `★ ${t.myRating}/5` : "Not rated"}</td>
                        <td>
                          <StatusBadge status={t.isCurrentTenant ? "Active" : "Expired"} />
                        </td>
                        <td>
                          <div className="action-row">
                            <Link
                              to={`/landlord/tenants/${t.tenantId}`}
                              className="btn btn-primary btn-sm"
                            >
                              View History
                            </Link>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              disabled={loadingModal}
                              onClick={() => void handleOpenRateModal(t)}
                            >
                              {t.myRating != null ? "Edit Rating" : "Rate Tenant"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <Pagination
                page={data?.page ?? page}
                totalPages={data?.totalPages ?? 1}
                totalCount={totalCount}
                pageSize={data?.pageSize ?? pageSize}
                onPageChange={setPage}
                onPageSizeChange={(nextSize) => {
                  setPage(1);
                  setPageSize(nextSize);
                }}
              />
            </>
          )}
        </LongSection>

        <QuickInfoSection
          title="Tenant Screening & Ratings"
          items={[
            { label: "Rating Aggregation", value: "vw_Tenant_Ratings" },
            { label: "Review Eligibility", value: "Requires a lease on your property" },
          ]}
          footer={
            <Link
              to="/landlord/reviews"
              className="btn btn-outline full-width"
              style={{ display: "block", textAlign: "center" }}
            >
              Open Reviews & Ratings
            </Link>
          }
        />
      </div>

      {ratingTarget && (
        <RateTenantModal
          open
          tenantId={ratingTarget.tenantId}
          tenantName={ratingTarget.fullName}
          existingReview={existingReview}
          onSuccess={() => void refetch()}
          onClose={() => setRatingTarget(null)}
        />
      )}
    </Layout>
  );
};
