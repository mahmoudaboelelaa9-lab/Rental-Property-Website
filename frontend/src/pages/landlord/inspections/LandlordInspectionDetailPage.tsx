import React, { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { SubBanner } from "../../../components/banner/SubBanner";
import { StatCard } from "../../../components/card/StatCard";
import { PageSeo } from "../../../components/common/PageSeo";
import { Layout } from "../../../components/layout/Layout";
import { ConfirmModal } from "../../../components/modal/ConfirmModal";
import { LongSection } from "../../../components/section/LongSection";
import { QuickInfoSection } from "../../../components/section/QuickInfoSection";
import { StatusBadge } from "../../../components/StatusBadge";
import { useAuthQuery } from "../../../hooks/useAuthQuery";
import { LandlordInspectionAPIs } from "../../../services/apis/landlord/LandlordInspectionAPIs";
import type { DamageRecord, DepositSettlementResult } from "../../../types/dtos/InspectionDtos";
import { getErrorMessage } from "../../../utils/ErrorHandling";
import { formatCurrency, formatDate } from "../../../utils/Formatter";
import {
  MAX_NUMERIC_VALUE,
  blockInvalidNumericKeys,
  validateNumberRange,
} from "../../../utils/validation";
import styles from "./LandlordInspectionDetailPage.module.css";

export const LandlordInspectionDetailPage: React.FC = () => {
  const { reportId } = useParams<{ reportId: string }>();
  const numericReportId = Number(reportId);

  const {
    data: report,
    loading,
    error,
    refetch,
  } = useAuthQuery(
    (signal) => LandlordInspectionAPIs.getByReportId(numericReportId, signal),
    [numericReportId],
    { enabled: Number.isFinite(numericReportId) && numericReportId > 0 }
  );

  const [editingItemNo, setEditingItemNo] = useState<number | null>(null);
  const [damageDesc, setDamageDesc] = useState("");
  const [damageCost, setDamageCost] = useState("");
  const [dueDays, setDueDays] = useState("7");

  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const [actionSuccess, setActionSuccess] = useState("");
  const [settlementResult, setSettlementResult] = useState<DepositSettlementResult | null>(null);

  const [deletingDamage, setDeletingDamage] = useState<DamageRecord | null>(null);
  const [convertingDamage, setConvertingDamage] = useState<DamageRecord | null>(null);
  const [finalizeModalOpen, setFinalizeModalOpen] = useState(false);

  const resetDamageForm = () => {
    setEditingItemNo(null);
    setDamageDesc("");
    setDamageCost("");
  };

  const handleSaveDamage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!report) return;
    setActionError("");
    setActionSuccess("");

    const trimmedDesc = damageDesc.trim();
    if (trimmedDesc.length < 3 || trimmedDesc.length > 300) {
      setActionError("Damage description must be between 3 and 300 characters.");
      return;
    }

    const costErr = validateNumberRange(damageCost, "Damage Cost", 0.01, MAX_NUMERIC_VALUE, {
      required: true,
    });
    if (costErr) {
      setActionError(costErr);
      return;
    }

    setBusy(true);
    try {
      const payload = { description: trimmedDesc, cost: Number(damageCost) };
      if (editingItemNo != null) {
        await LandlordInspectionAPIs.updateDamage(report.reportId, editingItemNo, payload);
        setActionSuccess("Damage record updated.");
      } else {
        await LandlordInspectionAPIs.addDamage(report.reportId, payload);
        setActionSuccess("Damage record added.");
      }
      resetDamageForm();
      await refetch();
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
    setActionSuccess("");
    try {
      await LandlordInspectionAPIs.deleteDamage(report.reportId, deletingDamage.itemNo);
      setDeletingDamage(null);
      setActionSuccess("Damage item removed.");
      await refetch();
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
    setActionSuccess("");
    try {
      await LandlordInspectionAPIs.convertDamageToMaintenance(
        report.reportId,
        convertingDamage.itemNo
      );
      setConvertingDamage(null);
      setActionSuccess(
        "Damage item converted into a Maintenance Request! Manage or record its repair cost in Maintenance."
      );
      await refetch();
    } catch (err) {
      setActionError(getErrorMessage(err, "Failed to convert damage to maintenance."));
      setConvertingDamage(null);
    } finally {
      setBusy(false);
    }
  };

  const handleFinalize = async () => {
    if (!report) return;
    const dueErr = validateNumberRange(dueDays, "Invoice Due Days", 0, 90, {
      required: true,
      integer: true,
    });
    if (dueErr) {
      setActionError(dueErr);
      setFinalizeModalOpen(false);
      return;
    }

    setBusy(true);
    setActionError("");
    setActionSuccess("");
    try {
      const result = await LandlordInspectionAPIs.finalizeSettlement(report.reportId, {
        dueDays: Number(dueDays),
      });
      setSettlementResult(result);
      setFinalizeModalOpen(false);
      setActionSuccess(result.message);
      await refetch();
    } catch (err) {
      setActionError(getErrorMessage(err, "Failed to finalize deposit settlement."));
      setFinalizeModalOpen(false);
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <Layout>
        <p className="subtitle">Loading move-out inspection...</p>
      </Layout>
    );
  }

  if (!report) {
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
        <div className="alert alert-error">{error || "Inspection report not found."}</div>
      </Layout>
    );
  }

  return (
    <Layout
      banner={
        <SubBanner
          title={report.propertyAddress}
          subtitle={`${report.district} · Tenant: ${report.tenantName} · Inspected ${formatDate(report.inspectionDate)}`}
          badge={
            <StatusBadge
              status={
                report.isFinalized
                  ? report.settlementInvoiceStatus || "Invoiced"
                  : "Open"
              }
            />
          }
          backTo="/landlord/inspections"
          backLabel="Back to Inspections"
          primaryAction={
            !report.isFinalized
              ? {
                  label: "Finalize Deposit Settlement",
                  onClick: () => setFinalizeModalOpen(true),
                  disabled: busy,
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

      {(error || actionError) && (
        <div className="alert alert-error">{actionError || error}</div>
      )}
      {actionSuccess && <div className="alert alert-success">{actionSuccess}</div>}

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
        <div className="alert alert-success">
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

          {!report.isFinalized && (
            <LongSection
              title={editingItemNo != null ? "Edit Damage Item" : "Add Damage Item"}
              subtitle="Itemized deductions compared against the lease security deposit"
            >
              <form onSubmit={handleSaveDamage} className={styles.formRow}>
                <label>
                  Damage Description *
                  <input
                    required
                    minLength={3}
                    maxLength={300}
                    placeholder="e.g., Cracked living room window glass"
                    value={damageDesc}
                    onChange={(e) => setDamageDesc(e.target.value)}
                  />
                </label>

                <label>
                  Repair / Replacement Cost (EGP) *
                  <input
                    type="number"
                    required
                    min={0.01}
                    max={MAX_NUMERIC_VALUE}
                    step="0.01"
                    placeholder="e.g., 1200"
                    value={damageCost}
                    onKeyDown={(e) => blockInvalidNumericKeys(e, true)}
                    onChange={(e) => setDamageCost(e.target.value)}
                  />
                </label>

                <div className="action-row">
                  <button type="submit" className="btn btn-primary" disabled={busy}>
                    {editingItemNo != null ? "Update Item" : "+ Add Damage"}
                  </button>
                  {editingItemNo != null && (
                    <button
                      type="button"
                      className="btn btn-outline"
                      onClick={resetDamageForm}
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </form>
            </LongSection>
          )}

          <LongSection
            title={`Itemized Damage Records (${report.damages.length})`}
            subtitle={
              report.isFinalized
                ? "Settlement invoice generated; damage items are locked for audit integrity"
                : "Convert any item to a Maintenance Request to track repairs & Expenses"
            }
          >
            {report.damages.length === 0 ? (
              <p className="subtitle" style={{ margin: 0 }}>
                No damage items recorded yet. If there are no damages, the full deposit is due back
                to the tenant.
              </p>
            ) : (
              <div className={styles.tableWrap}>
                <table>
                  <thead>
                    <tr>
                      <th>Description</th>
                      <th>Cost</th>
                      <th>Maintenance Link</th>
                      <th>Actions</th>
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
                          {d.maintenanceReqId ? (
                            <Link
                              to={`/landlord/maintenance/${d.maintenanceReqId}`}
                              className="btn btn-outline btn-sm"
                            >
                              View Repair ({d.maintenanceStatus})
                            </Link>
                          ) : (
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              disabled={busy}
                              onClick={() => setConvertingDamage(d)}
                            >
                              Convert to Maintenance
                            </button>
                          )}
                        </td>
                        <td>
                          {report.isFinalized ? (
                            <span className="field-hint">Finalized</span>
                          ) : (
                            <div className="action-row">
                              <button
                                type="button"
                                className="btn btn-outline btn-sm"
                                disabled={busy}
                                onClick={() => {
                                  setEditingItemNo(d.itemNo);
                                  setDamageDesc(d.description);
                                  setDamageCost(String(d.cost));
                                }}
                              >
                                Edit
                              </button>
                              {!d.maintenanceReqId && (
                                <button
                                  type="button"
                                  className="btn btn-danger btn-sm"
                                  disabled={busy}
                                  onClick={() => setDeletingDamage(d)}
                                >
                                  Delete
                                </button>
                              )}
                            </div>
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
              label: "Settlement Invoice",
              value: report.isFinalized
                ? `Issued (${report.settlementInvoiceStatus || "Unpaid"})`
                : report.balanceBilledToTenant > 0
                ? "Pending finalization"
                : "Not required",
            },
          ]}
          footer={
            !report.isFinalized ? (
              <label>
                Settlement Invoice Due Days (if shortfall &gt; 0)
                <input
                  type="number"
                  min={0}
                  max={90}
                  value={dueDays}
                  onKeyDown={(e) => blockInvalidNumericKeys(e, false)}
                  onChange={(e) => setDueDays(e.target.value)}
                />
              </label>
            ) : (
              <Link
                to={`/landlord/leases/${report.leaseId}`}
                className="btn btn-outline full-width"
                style={{ textAlign: "center" }}
              >
                View Lease Contract
              </Link>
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
            ? `Total damages (${formatCurrency(report.totalDamages)}) exceed the security deposit (${formatCurrency(report.securityDeposit)}). Finalizing will automatically generate a Tenant Inspection Settlement invoice for ${formatCurrency(report.balanceBilledToTenant)} due in ${dueDays || 7} day(s).`
            : `Total damages (${formatCurrency(report.totalDamages)}) are covered by the security deposit (${formatCurrency(report.securityDeposit)}). ${formatCurrency(report.depositToReturnToTenant)} is due back to the tenant and no shortfall invoice is required.`
        }
        confirmLabel="Finalize Settlement"
        variant={report.balanceBilledToTenant > 0 ? "warning" : "success"}
        busy={busy}
        onCancel={() => setFinalizeModalOpen(false)}
        onConfirm={() => void handleFinalize()}
      />
    </Layout>
  );
};
