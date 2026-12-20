import React, { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { SubBanner } from "../../../components/banner/SubBanner";
import { StatCard } from "../../../components/card/StatCard";
import { EmptyState } from "../../../components/common/EmptyState";
import { ErrorState } from "../../../components/common/ErrorState";
import { PageSeo } from "../../../components/common/PageSeo";
import { Layout } from "../../../components/layout/Layout";
import { LongSection } from "../../../components/section/LongSection";
import { QuickInfoSection } from "../../../components/section/QuickInfoSection";
import { DetailPageSkeleton } from "../../../components/skeleton";
import { StatusBadge } from "../../../components/StatusBadge";
import { useAuthQuery } from "../../../hooks/useAuthQuery";
import { queryKeys } from "../../../hooks/queryKeys";
import { LandlordTenantAPIs } from "../../../services/apis/landlord/LandlordTenantAPIs";
import { formatCurrency, formatDate, formatDateTime } from "../../../utils/Formatter";
import { getUserBanTooltip, getUserStatusLabel } from "../../../utils/userStatus";
import { RateTenantModal } from "../reviews/RateTenantModal";
import styles from "./LandlordTenantHistoryPage.module.css";

export const LandlordTenantHistoryPage: React.FC = () => {
  const { tenantId } = useParams<{ tenantId: string }>();
  const numericTenantId = Number(tenantId);
  const isValidTenantId = Number.isFinite(numericTenantId) && numericTenantId > 0;
  const [rateOpen, setRateOpen] = useState(false);

  const { data, isPending, isError, parsedError, refetch } = useAuthQuery(
    (signal) => LandlordTenantAPIs.getTenantDetail(numericTenantId, signal),
    queryKeys.tenants.landlordHistory(numericTenantId),
    { enabled: isValidTenantId }
  );

  if (!isValidTenantId) {
    return (
      <Layout
        banner={
          <SubBanner
            title="Tenant Rental History"
            backTo="/landlord/tenants"
            backLabel="Back to Tenants Directory"
          />
        }
      >
        <ErrorState error="Invalid tenant ID." />
      </Layout>
    );
  }

  if (isPending) {
    return (
      <Layout
        banner={
          <SubBanner
            title="Tenant Rental History"
            backTo="/landlord/tenants"
            backLabel="Back to Tenants Directory"
          />
        }
      >
        <DetailPageSkeleton label="Loading tenant profile and rental history..." />
      </Layout>
    );
  }

  if (isError || !data) {
    return (
      <Layout
        banner={
          <SubBanner
            title="Tenant Rental History"
            backTo="/landlord/tenants"
            backLabel="Back to Tenants Directory"
          />
        }
      >
        <ErrorState
          error={parsedError ?? "Tenant profile unavailable."}
          onRetry={() => void refetch()}
        />
      </Layout>
    );
  }

  const totalPaidAll = data.leases.reduce((sum, l) => sum + l.totalPaid, 0);
  const totalOverdueAll = data.leases.reduce((sum, l) => sum + l.overdueBalance, 0);
  const statusLabel = getUserStatusLabel(data);
  const banTooltip = getUserBanTooltip(data);

  return (
    <Layout
      banner={
        <SubBanner
          title={data.fullName}
          subtitle={`@${data.userName} · ${data.email}`}
          badge={<StatusBadge status={statusLabel} title={banTooltip} />}
          backTo="/landlord/tenants"
          backLabel="Back to Tenants Directory"
          primaryAction={
            data.canRate
              ? {
                  label: data.myReview ? "Edit My Rating" : "Rate Tenant",
                  onClick: () => setRateOpen(true),
                }
              : undefined
          }
        />
      }
    >
      <PageSeo
        title={`${data.fullName} — Tenant History`}
        description="Inspect tenant lease contracts, registered co-occupants, billing totals, and landlord reviews."
      />

      <div className="statsRow">
        <StatCard
          label="Platform Rating"
          value={data.reviewCount > 0 ? `★ ${data.avgRating.toFixed(2)}` : "No ratings"}
          subtitle={`${data.reviewCount} review(s)`}
          variant="primary"
        />
        <StatCard label="Leases on My Properties" value={data.leases.length} />
        <StatCard label="Total Rent Paid" value={formatCurrency(totalPaidAll)} variant="success" />
        <StatCard
          label="Overdue Balance"
          value={formatCurrency(totalOverdueAll)}
          variant={totalOverdueAll > 0 ? "danger" : "default"}
        />
      </div>

      <div className="contentGrid">
        <div className={styles.stackGap}>
          <LongSection
            title="Lease Contracts & Co-Occupants"
            subtitle="All rental agreements this tenant held across your properties"
          >
            {data.leases.length === 0 ? (
              <EmptyState title="No Leases" description="No leases found for this tenant." />
            ) : (
              <div className={styles.stackGap}>
                {data.leases.map((lease) => (
                  <article key={lease.leaseId} className={styles.leaseCard}>
                    <div className={styles.leaseHeader}>
                      <div>
                        <h4 style={{ margin: 0 }}>{lease.propertyAddress}</h4>
                        <div className="field-hint">
                          {lease.district} · {formatDate(lease.startDate)} →{" "}
                          {formatDate(lease.endDate)}
                        </div>
                      </div>
                      <div className="action-row">
                        <StatusBadge status={lease.status} />
                        <Link
                          to={`/landlord/leases/${lease.leaseId}`}
                          className="btn btn-outline btn-sm"
                        >
                          Open Lease
                        </Link>
                      </div>
                    </div>

                    <div className={styles.leaseMetrics}>
                      <div>
                        <span className={styles.metricLabel}>Monthly Rent</span>
                        <span className={styles.metricValue}>
                          {lease.monthlyRent != null ? formatCurrency(lease.monthlyRent) : "—"}
                        </span>
                      </div>
                      <div>
                        <span className={styles.metricLabel}>Security Deposit</span>
                        <span className={styles.metricValue}>
                          {formatCurrency(lease.securityDeposit ?? 0)}
                        </span>
                      </div>
                      <div>
                        <span className={styles.metricLabel}>Total Billed</span>
                        <span className={styles.metricValue}>
                          {formatCurrency(lease.totalBilled)}
                        </span>
                      </div>
                      <div>
                        <span className={styles.metricLabel}>Total Paid</span>
                        <span className={styles.metricValue}>
                          {formatCurrency(lease.totalPaid)}
                        </span>
                      </div>
                      <div>
                        <span className={styles.metricLabel}>Overdue Balance</span>
                        <span className={styles.metricValue}>
                          {formatCurrency(lease.overdueBalance)}
                        </span>
                      </div>
                    </div>

                    <div>
                      <strong style={{ fontSize: "0.88rem" }}>
                        Registered Co-Occupants ({lease.occupants.length})
                      </strong>
                      {lease.occupants.length === 0 ? (
                        <p className={styles.emptyText} style={{ fontSize: "0.86rem" }}>
                          No co-occupants registered on this lease.
                        </p>
                      ) : (
                        <div className={styles.tableWrap} style={{ marginTop: "0.45rem" }}>
                          <table>
                            <thead>
                              <tr>
                                <th>Full Name</th>
                                <th>Relationship</th>
                                <th>Date of Birth</th>
                                <th>Age</th>
                              </tr>
                            </thead>
                            <tbody>
                              {lease.occupants.map((occ) => (
                                <tr key={occ.occupantNo}>
                                  <td>{occ.fullName}</td>
                                  <td>{occ.relationship || "—"}</td>
                                  <td>{formatDate(occ.dateOfBirth)}</td>
                                  <td>{occ.age != null ? `${occ.age} yrs` : "—"}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </LongSection>

          <LongSection
            title="Landlord Reviews for This Tenant"
            subtitle="Reviews from landlords across the platform"
          >
            {data.reviews.length === 0 ? (
              <EmptyState
                title="No Landlord Reviews"
                description="No landlord reviews recorded for this tenant yet."
              />
            ) : (
              <div className={styles.stackGap}>
                {data.reviews.map((rev) => (
                  <article key={`${rev.landlordId}-${rev.tenantId}`} className={styles.reviewCard}>
                    <div className={styles.reviewHeader}>
                      <strong>{rev.landlordName}</strong>
                      <span style={{ color: "var(--star-color)", fontWeight: 700 }}>
                        ★ {rev.rate} / 5 ·{" "}
                        <span className="field-hint">{formatDateTime(rev.createdAt)}</span>
                      </span>
                    </div>
                    {rev.comment && <p style={{ margin: "0.35rem 0 0" }}>{rev.comment}</p>}
                  </article>
                ))}
              </div>
            )}
          </LongSection>
        </div>

        <QuickInfoSection
          title="Tenant Profile"
          items={[
            { label: "Full Name", value: data.fullName },
            { label: "Username", value: `@${data.userName}` },
            { label: "Email", value: data.email },
            { label: "Phone", value: data.phone || "—" },
            {
              label: "Age",
              value: data.age != null ? `${data.age} years` : "—",
            },
            {
              label: "Status",
              value: <StatusBadge status={statusLabel} title={banTooltip} />,
            },
            {
              label: "My Rating",
              value: data.myReview ? `★ ${data.myReview.rate} / 5` : "Not rated yet",
            },
          ]}
          footer={
            data.canRate ? (
              <button
                type="button"
                className="btn btn-primary full-width"
                onClick={() => setRateOpen(true)}
              >
                {data.myReview ? "Edit My Tenant Rating" : "Rate This Tenant"}
              </button>
            ) : undefined
          }
        />
      </div>

      <RateTenantModal
        open={rateOpen}
        tenantId={data.tenantId}
        tenantName={data.fullName}
        existingReview={data.myReview ?? null}
        onSuccess={() => void refetch()}
        onClose={() => setRateOpen(false)}
      />
    </Layout>
  );
};
