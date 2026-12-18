import React, { useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { SubBanner } from "../../../components/banner/SubBanner";
import { StatCard } from "../../../components/card/StatCard";
import { ErrorState } from "../../../components/common/ErrorState";
import { PageSeo } from "../../../components/common/PageSeo";
import { Layout } from "../../../components/layout/Layout";
import { ConfirmModal } from "../../../components/modal/ConfirmModal";
import { LongSection } from "../../../components/section/LongSection";
import { QuickInfoSection } from "../../../components/section/QuickInfoSection";
import { DetailPageSkeleton } from "../../../components/skeleton";
import { StatusBadge } from "../../../components/StatusBadge";
import { useAuthQuery } from "../../../hooks/useAuthQuery";
import { useToast } from "../../../hooks/useToast";
import { queryClient } from "../../../hooks/queryClient";
import { queryKeys } from "../../../hooks/queryKeys";
import { LandlordInspectionAPIs } from "../../../services/apis/landlord/LandlordInspectionAPIs";
import type { DamageRecord, DepositSettlementResult } from "../../../types/dtos/InspectionDtos";
import { getErrorMessage } from "../../../utils/ErrorHandling";
import { formatCurrency, formatDate } from "../../../utils/Formatter";
import { blockInvalidNumericKeys, validateNumberRange } from "../../../utils/validation";
import styles from "./LandlordInspectionDetailPage.module.css";
import { AddDamageForm } from "./components/AddDamageForm";
import { DamageRecordsSection } from "./components/DamageRecordsSection";

export const LandlordInspectionDetailPage: React.FC = () => {
  const { reportId } = useParams<{ reportId: string }>();
  const numericReportId = Number(reportId);
  const toast = useToast();

  const {
    data: report,
    isPending,
    isError,
    parsedError,
    refetch,
  } = useAuthQuery(
    (signal) => LandlordInspectionAPIs.getByReportId(numericReportId, signal),
    queryKeys.inspections.detail(numericReportId, "report"),
    { enabled: Number.isFinite(numericReportId) && numericReportId > 0 }
  );

  const [editingDamage, setEditingDamage] = useState<DamageRecord | null>(null);
  const [dueDays, setDueDays] = useState("7");
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const [settlementResult, setSettlementResult] = useState<DepositSettlementResult | null>(null);

  const [deletingDamage, setDeletingDamage] = useState<DamageRecord | null>(null);
  const [convertingDamage, setConvertingDamage] = useState<DamageRecord | null>(null);
  const [finalizeModalOpen, setFinalizeModalOpen] = useState(false);

  const finalizingRef = useRef(false);

  const handleSaveDamage = async (payload: { description: string; cost: number }) => {
    if (!report) return;
    setActionError("");
    setBusy(true);
    try {
      if (editingDamage) {
        await LandlordInspectionAPIs.updateDamage(report.reportId, editingDamage.itemNo, payload);
        toast.success("Damage record updated.");
      } else {
        await LandlordInspectionAPIs.addDamage(report.reportId, payload);
        toast.success("Damage record added.");
      }
      setEditingDamage(null);
      await queryClient.invalidateQueries({ queryKey: queryKeys.inspections.all });
    } catch (err) {
      setActionError(getErrorMessage(err, "Failed to save damage record."));
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteDamage = async () => {
    if (!report || !deletingDamage) return;
    setBusy(true);
    setActionError("");
    try {
      await LandlordInspectionAPIs.deleteDamage(report.reportId, deletingDamage.itemNo);
      setDeletingDamage(null);
      toast.success("Damage item removed.");
      await queryClient.invalidateQueries({ queryKey: queryKeys.inspections.all });
    } catch (err) {
      setActionError(getErrorMessage(err, "Failed to remove damage item."));
      setDeletingDamage(null);
    } finally {
      setBusy(false);
    }
  };

  const handleConvertToMaintenance = async () => {
    if (!report || !convertingDamage) return;
    setBusy(true);
    setActionError("");
    try {
      await LandlordInspectionAPIs.convertDamageToMaintenance(
        report.reportId,
        convertingDamage.itemNo
      );
      setConvertingDamage(null);
      toast.success(
        "Damage item converted into a Maintenance Request! Manage its repair cost in Maintenance."
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.inspections.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.maintenance.all }),
      ]);
    } catch (err) {
      setActionError(getErrorMessage(err, "Failed to convert damage to maintenance."));
      setConvertingDamage(null);
    } finally {
      setBusy(false);
    }
  };

  const handleFinalize = async () => {
    if (
      !report ||
      finalizingRef.current ||
      report.isFinalized ||
      settlementResult ||
      (report.leaseStatus !== "Expired" && report.leaseStatus !== "Terminated")
    ) {
      return;
    }

    const dueErr = validateNumberRange(dueDays, "Invoice Due Days", 0, 90, {
      required: true,
      integer: true,
    });
    if (dueErr) {
      setActionError(dueErr);
      setFinalizeModalOpen(false);
      return;
    }

    finalizingRef.current = true;
    setBusy(true);
    setActionError("");
    try {
      const result = await LandlordInspectionAPIs.finalizeSettlement(report.reportId, {
        dueDays: Number(dueDays),
      });
      setSettlementResult(result);
      setFinalizeModalOpen(false);
      toast.success(result.message);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.inspections.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.billing.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.expenses.all }),
      ]);
    } catch (err) {
      setActionError(getErrorMessage(err, "Failed to finalize deposit settlement."));
      setFinalizeModalOpen(false);
    } finally {
      finalizingRef.current = false;
      setBusy(false);
    }
  };

  if (isPending) {
    return (
      <Layout>
        <DetailPageSkeleton label="Loading move-out inspection..." />
      </Layout>
    );
  }

  if (isError || !report) {
    return (
      <Layout
        banner={
          <SubBanner
            title="Inspection Report"
            backTo="/landlord/inspections"
            backLabel="Back to Inspections"
          />
        }
      >
        <ErrorState
          error={parsedError ?? "Inspection report not found."}
          onRetry={() => void refetch()}
        />
      </Layout>
    );
  }

  const isFinalized = report.isFinalized || Boolean(settlementResult);
  const canFinalizeByLeaseStatus =
    report.leaseStatus === "Expired" || report.leaseStatus === "Terminated";

  return (
    <Layout
      banner={
        <SubBanner
          title={report.propertyAddress}
          subtitle={`${report.district} · Tenant: ${report.tenantName} · Inspected ${formatDate(report.inspectionDate)}`}
          badge={<StatusBadge status={isFinalized ? "Finalized (Locked)" : "Open"} />}
          backTo="/landlord/inspections"
          backLabel="Back to Inspections"
          primaryAction={
            !isFinalized
              ? {
                  label: "Finalize Deposit Settlement",
                  onClick: () => setFinalizeModalOpen(true),
                  disabled: busy || !canFinalizeByLeaseStatus,
                }
              : undefined
          }
        />
      }
    >
      <PageSeo
        title={`Inspection — ${report.propertyAddress}`}
        description="Manage itemized move-out damages and finalize security deposit settlement."
      />

      {actionError && (
        <div className="alert alert-error" role="alert">
          {actionError}
        </div>
      )}

      <div className="statsRow">
        <StatCard
          label="Security Deposit Held"
          value={formatCurrency(report.securityDeposit)}
          variant="primary"
        />
        <StatCard
          label="Total Itemized Damages"
          value={formatCurrency(report.totalDamages)}
          subtitle={`${report.damageCount} ${report.damageCount === 1 ? "item" : "items"}`}
          variant="warning"
        />
        <StatCard
          label="Deposit to Return"
          value={formatCurrency(report.depositToReturnToTenant)}
          variant="success"
        />
        <StatCard
          label="Shortfall to Bill Tenant"
          value={formatCurrency(report.balanceBilledToTenant)}
          variant={report.balanceBilledToTenant > 0 ? "danger" : "default"}
        />
      </div>

      {settlementResult && (
        <div className="alert alert-success" role="status">
          <strong>Settlement Complete:</strong> {settlementResult.message}
        </div>
      )}

      <div className="contentGrid">
        <div className={styles.stack}>
          {report.description && (
            <LongSection title="Inspection Notes">
              <div className={styles.notesBox}>{report.description}</div>
            </LongSection>
          )}

          {!isFinalized && (
            <AddDamageForm
              key={editingDamage ? `edit-${editingDamage.itemNo}` : `new-${report.damages.length}`}
              editingDamage={editingDamage}
              busy={busy}
              onSave={handleSaveDamage}
              onCancelEdit={() => setEditingDamage(null)}
            />
          )}

          <DamageRecordsSection
            report={report}
            isFinalized={isFinalized}
            busy={busy}
            onEdit={setEditingDamage}
            onDelete={setDeletingDamage}
            onConvert={setConvertingDamage}
          />
        </div>

        <QuickInfoSection
          title="Lease & Settlement"
          items={[
            { label: "Property", value: report.propertyAddress },
            { label: "District", value: report.district },
            { label: "Tenant", value: report.tenantName },
            { label: "Lease Status", value: <StatusBadge status={report.leaseStatus} /> },
            {
              label: "Lease Period",
              value: `${formatDate(report.leaseStartDate)} – ${formatDate(report.leaseEndDate)}`,
            },
            {
              label: "Settlement Outcome",
              value: isFinalized
                ? report.balanceBilledToTenant > 0
                  ? `Billed to Tenant (${report.settlementInvoiceStatus || "Unpaid"})`
                  : report.depositToReturnToTenant > 0
                    ? "Deposit refund recorded in Landlord Expenses (Other)"
                    : "Settled (damages equal deposit)"
                : report.balanceBilledToTenant > 0
                  ? "Pending finalization (invoice required)"
                  : report.depositToReturnToTenant > 0
                    ? "Pending finalization (deposit refund due)"
                    : "Pending finalization",
            },
          ]}
          footer={
            !isFinalized ? (
              <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                {!canFinalizeByLeaseStatus && (
                  <div className="alert alert-warning" role="status" style={{ marginBottom: 0 }}>
                    Finalize is only available once the lease is Expired or Terminated.
                  </div>
                )}
                <label htmlFor="settlement-due-days">
                  Settlement Invoice Due Days (if shortfall &gt; 0)
                  <input
                    id="settlement-due-days"
                    type="number"
                    min={0}
                    max={90}
                    value={dueDays}
                    disabled={busy || !canFinalizeByLeaseStatus}
                    onKeyDown={(e) => blockInvalidNumericKeys(e, false)}
                    onChange={(e) => setDueDays(e.target.value)}
                  />
                </label>
                <button
                  type="button"
                  data-testid="inspection-finalize-btn"
                  className="btn btn-primary full-width"
                  disabled={busy || !canFinalizeByLeaseStatus}
                  onClick={() => setFinalizeModalOpen(true)}
                >
                  Finalize Deposit Settlement
                </button>
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "0.65rem" }}>
                <div className="field-hint">
                  This inspection report is finalized and locked. Damage records can no longer be
                  modified.
                </div>
                <Link
                  to={`/landlord/leases/${report.leaseId}`}
                  className="btn btn-outline full-width"
                  style={{ textAlign: "center" }}
                >
                  View Lease Contract
                </Link>
              </div>
            )
          }
        />
      </div>

      <ConfirmModal
        open={Boolean(deletingDamage)}
        title="Delete Damage Record?"
        message={
          deletingDamage
            ? `Remove "${deletingDamage.description}" (${formatCurrency(deletingDamage.cost)}) from this inspection report?`
            : ""
        }
        confirmLabel="Delete Item"
        variant="danger"
        busy={busy}
        onCancel={() => setDeletingDamage(null)}
        onConfirm={() => void handleDeleteDamage()}
      />

      <ConfirmModal
        open={Boolean(convertingDamage)}
        title="Convert Damage to Maintenance Request?"
        message={
          convertingDamage
            ? `Create a new Maintenance Request for "${convertingDamage.description}" (estimated ${formatCurrency(convertingDamage.cost)}) so you can repair it and log the cost to Landlord Expenses?`
            : ""
        }
        confirmLabel="Convert to Maintenance"
        variant="primary"
        busy={busy}
        onCancel={() => setConvertingDamage(null)}
        onConfirm={() => void handleConvertToMaintenance()}
      />

      <ConfirmModal
        open={finalizeModalOpen}
        title="Finalize Deposit Settlement?"
        message={
          report.balanceBilledToTenant > 0
            ? `Total damages (${formatCurrency(report.totalDamages)}) exceed the security deposit (${formatCurrency(report.securityDeposit)}). Finalizing will bill a Tenant Inspection Settlement invoice for ${formatCurrency(report.balanceBilledToTenant)} due in ${dueDays || 7} day(s) and permanently lock this inspection.`
            : report.depositToReturnToTenant > 0
              ? `Total damages (${formatCurrency(report.totalDamages)}) are below the security deposit (${formatCurrency(report.securityDeposit)}). Finalizing will record the refundable deposit balance (${formatCurrency(report.depositToReturnToTenant)}) under your Landlord Expenses (Other) and permanently lock this inspection.`
              : `Total damages (${formatCurrency(report.totalDamages)}) exactly equal the security deposit (${formatCurrency(report.securityDeposit)}). No invoice or refund expense is needed, and this inspection will be permanently locked.`
        }
        confirmLabel="Finalize Settlement"
        variant={report.balanceBilledToTenant > 0 ? "warning" : "success"}
        busy={busy}
        onCancel={() => {
          if (!busy) setFinalizeModalOpen(false);
        }}
        onConfirm={() => void handleFinalize()}
      />
    </Layout>
  );
};