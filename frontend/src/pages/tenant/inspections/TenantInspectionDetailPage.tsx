import React from "react";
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
import { TenantInspectionAPIs } from "../../../services/apis/tenant/TenantInspectionAPIs";
import { formatCurrency, formatDate } from "../../../utils/Formatter";
import styles from "./TenantInspectionDetailPage.module.css";

interface Props {
  lookupBy?: "report" | "lease";
}

export const TenantInspectionDetailPage: React.FC<Props> = ({ lookupBy = "report" }) => {
  const { reportId, leaseId } = useParams<{ reportId?: string; leaseId?: string }>();
  const targetId = lookupBy === "lease" ? Number(leaseId) : Number(reportId);

  const {
    data: report,
    isPending,
    isError,
    parsedError,
    refetch,
  } = useAuthQuery(
    (signal) =>
      lookupBy === "lease"
        ? TenantInspectionAPIs.getByLeaseId(targetId, signal)
        : TenantInspectionAPIs.getByReportId(targetId, signal),
    queryKeys.inspections.detail(targetId, lookupBy),
    { enabled: Number.isFinite(targetId) && targetId > 0 }
  );

  if (isPending) {
    return (
      <Layout>
        <DetailPageSkeleton label="Loading move-out inspection settlement..." />
      </Layout>
    );
  }

  if (isError || !report) {
    return (
      <Layout
        banner={
          <SubBanner
            title="Move-Out Settlement"
            backTo="/tenant/inspections"
            backLabel="Back to Move-Out Settlements"
          />
        }
      >
        <ErrorState
          error={parsedError ?? "No move-out inspection report found for this lease yet."}
          onRetry={() => void refetch()}
        />
      </Layout>
    );
  }

  const hasSettlementInvoice =
    report.isFinalized &&
    (report.settlementInvoiceId != null || report.balanceBilledToTenant > 0);
  const badgeStatus = !report.isFinalized
    ? "Open"
    : hasSettlementInvoice
      ? report.settlementInvoiceStatus || "Unpaid"
      : report.depositToReturnToTenant > 0
        ? "Deposit Refunded"
        : "Settled";

  return (
    <Layout
      banner={
        <SubBanner
          title={report.propertyAddress}
          subtitle={`${report.district} · Landlord: ${report.landlordName} · Inspected ${formatDate(report.inspectionDate)}`}
          badge={<StatusBadge status={badgeStatus} />}
          backTo="/tenant/inspections"
          backLabel="Back to Move-Out Settlements"
          actions={
            hasSettlementInvoice ? (
              <Link to="/tenant/invoices" className="btn btn-primary">
                Pay Settlement Invoice
              </Link>
            ) : undefined
          }
        />
      }
    >
      <PageSeo
        title={`Settlement — ${report.propertyAddress}`}
        description="Read-only itemized move-out damage breakdown and security deposit settlement."
      />

      <div className="statsRow">
        <StatCard
          label="Security Deposit"
          value={formatCurrency(report.securityDeposit)}
          variant="primary"
        />
        <StatCard
          label="Total Damages"
          value={formatCurrency(report.totalDamages)}
          subtitle={`${report.damageCount} ${report.damageCount === 1 ? "item" : "items"}`}
          variant="warning"
        />
        <StatCard
          label="Deposit Returned to You"
          value={formatCurrency(report.depositToReturnToTenant)}
          variant="success"
        />
        <StatCard
          label="Shortfall Billed"
          value={formatCurrency(report.balanceBilledToTenant)}
          variant={report.balanceBilledToTenant > 0 ? "danger" : "default"}
          footerLink={
            hasSettlementInvoice ? { to: "/tenant/invoices", label: "Open My Invoices" } : undefined
          }
        />
      </div>

      <div className="contentGrid">
        <div className={styles.stack}>
          {report.description && (
            <LongSection title="Landlord Inspection Notes">
              <div className={styles.notesBox}>{report.description}</div>
            </LongSection>
          )}

          <LongSection
            title={`Itemized Damage Breakdown (${report.damages.length})`}
            subtitle="Read-only move-out inspection findings"
          >
            {report.damages.length === 0 ? (
              <EmptyState
                title="No Damages Recorded"
                description="No property damages were recorded during this move-out inspection."
              />
            ) : (
              <div className={styles.tableWrap}>
                <table>
                  <thead>
                    <tr>
                      <th>Damage Description</th>
                      <th>Assessed Cost</th>
                      <th>Repair Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.damages.map((d) => (
                      <tr key={`${d.reportId}-${d.itemNo}`}>
                        <td>
                          <strong>{d.description}</strong>
                        </td>
                        <td>
                          <strong>{formatCurrency(d.cost)}</strong>
                        </td>
                        <td>
                          {d.maintenanceStatus ? (
                            <StatusBadge status={d.maintenanceStatus} />
                          ) : (
                            <span className="field-hint">Assessed deduction</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </LongSection>
        </div>

        <QuickInfoSection
          title="Lease & Invoice Summary"
          items={[
            { label: "Property", value: report.propertyAddress },
            { label: "District", value: report.district },
            { label: "Landlord", value: report.landlordName },
            { label: "Lease Status", value: <StatusBadge status={report.leaseStatus} /> },
            {
              label: "Lease Period",
              value: `${formatDate(report.leaseStartDate)} – ${formatDate(report.leaseEndDate)}`,
            },
            {
              label: "Settlement Invoice",
              value: hasSettlementInvoice
                ? report.settlementInvoiceStatus || "Issued"
                : report.isFinalized && report.depositToReturnToTenant > 0
                  ? "Deposit refund issued (no invoice)"
                  : report.isFinalized
                    ? "Settled (0 EGP balance)"
                    : "None issued",
            },
          ]}
          footer={
            <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
              <Link
                to={`/leases/${report.leaseId}`}
                className="btn btn-outline full-width"
                style={{ textAlign: "center" }}
              >
                View Lease Contract
              </Link>
              {hasSettlementInvoice && (
                <Link
                  to="/tenant/invoices"
                  className="btn btn-primary full-width"
                  style={{ textAlign: "center" }}
                >
                  Pay Invoices
                </Link>
              )}
            </div>
          }
        />
      </div>
    </Layout>
  );
};
