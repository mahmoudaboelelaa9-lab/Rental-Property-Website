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
import { TenantInspectionAPIs } from "../../../services/apis/tenant/TenantInspectionAPIs";
import { formatCurrency, formatDate } from "../../../utils/Formatter";
import styles from "./TenantInspectionsListPage.module.css";

export const TenantInspectionsListPage: React.FC = () => {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_ADMIN_PAGE_SIZE);

  const { data, isPending, isFetching, isError, parsedError, refetch } = useAuthQuery(
    (signal) => TenantInspectionAPIs.getMyInspections({ page, pageSize }, signal),
    queryKeys.inspections.tenantList({ page, pageSize })
  );

  const items = data?.items ?? [];
  const totalCount = data?.totalCount ?? 0;
  const totalRefund = items.reduce((sum, r) => sum + r.depositToReturnToTenant, 0);
  const totalBilled = items.reduce((sum, r) => sum + r.balanceBilledToTenant, 0);

  return (
    <Layout
      banner={
        <SubBanner
          title="Move-Out Settlements & Inspections"
          subtitle="Read-only breakdown of move-out damage reports, deposit returns, and any settlement invoices"
          actions={
            <Link to="/tenant/invoices" className="btn btn-primary">
              Go to My Invoices
            </Link>
          }
        />
      }
    >
      <PageSeo
        title="Move-Out Settlements"
        description="View move-out inspection reports and security deposit settlements for your leases."
      />

      {isPending ? (
        <StatCardSkeleton count={3} label="Loading move-out settlements..." />
      ) : (
        <div className="statsRow">
          <StatCard label="Inspection Reports" value={totalCount} variant="primary" />
          <StatCard
            label="Deposit Refund Due (Page)"
            value={formatCurrency(totalRefund)}
            variant="success"
          />
          <StatCard
            label="Shortfall Billed (Page)"
            value={formatCurrency(totalBilled)}
            variant={totalBilled > 0 ? "danger" : "default"}
            footerLink={{ to: "/tenant/invoices", label: "Pay Invoices" }}
          />
        </div>
      )}

      <div className="contentGrid">
        <LongSection
          title="My Inspection Reports"
          headerAction={
            <button type="button" className="btn btn-outline btn-sm" onClick={() => void refetch()}>
              {isFetching && !isPending ? "Refreshing..." : "Refresh"}
            </button>
          }
        >
          {isPending ? (
            <TableSkeleton rows={5} columns={7} label="Loading your move-out inspections..." />
          ) : isError ? (
            <ErrorState error={parsedError} onRetry={() => void refetch()} />
          ) : items.length === 0 ? (
            <EmptyState
              title="No Move-Out Inspections"
              description="No move-out inspection reports have been recorded for your leases yet."
              actionLabel="View My Leases"
              actionTo="/leases"
            />
          ) : (
            <>
              <div className={styles.tableWrap}>
                <table>
                  <thead>
                    <tr>
                      <th>Property & Landlord</th>
                      <th>Inspection Date</th>
                      <th>Security Deposit</th>
                      <th>Total Damages</th>
                      <th>Settlement Summary</th>
                      <th>Status</th>
                      <th>Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((rep) => (
                      <tr key={rep.reportId}>
                        <td>
                          <strong>{rep.propertyAddress}</strong>
                          <div className="field-hint">
                            {rep.district} · Landlord: {rep.landlordName}
                          </div>
                        </td>
                        <td>{formatDate(rep.inspectionDate)}</td>
                        <td>{formatCurrency(rep.securityDeposit)}</td>
                        <td>
                          <strong>{formatCurrency(rep.totalDamages)}</strong>
                          <div className="field-hint">
                            {rep.damageCount} {rep.damageCount === 1 ? "item" : "items"}
                          </div>
                        </td>
                        <td>
                          {rep.balanceBilledToTenant > 0 ? (
                            <strong style={{ color: "var(--badge-red-text)" }}>
                              Balance Billed: {formatCurrency(rep.balanceBilledToTenant)}
                            </strong>
                          ) : (
                            <strong style={{ color: "var(--badge-green-text)" }}>
                              Deposit Return: {formatCurrency(rep.depositToReturnToTenant)}
                            </strong>
                          )}
                        </td>
                        <td>
                          <StatusBadge
                            status={
                              !rep.isFinalized
                                ? "Open"
                                : rep.settlementInvoiceId != null || rep.balanceBilledToTenant > 0
                                  ? rep.settlementInvoiceStatus || "Unpaid"
                                  : rep.depositToReturnToTenant > 0
                                    ? "Deposit Refunded"
                                    : "Settled"
                            }
                          />
                        </td>
                        <td>
                          <Link
                            to={`/tenant/inspections/${rep.reportId}`}
                            className="btn btn-outline btn-sm"
                          >
                            View Breakdown
                          </Link>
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
          title="Understanding Your Deposit"
          items={[
            { label: "Damages ≤ Deposit", value: "Difference is refunded to you" },
            {
              label: "Damages > Deposit",
              value: "Shortfall billed via Inspection Settlement invoice",
            },
            { label: "Questions?", value: "Review itemized damages or pay via My Invoices" },
          ]}
        />
      </div>
    </Layout>
  );
};
