import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { SubBanner } from "../../../components/banner/SubBanner";
import { PageSeo } from "../../../components/common/PageSeo";
import { Layout } from "../../../components/layout/Layout";
import { ConfirmModal } from "../../../components/modal/ConfirmModal";
import { LongSection } from "../../../components/section/LongSection";
import { QuickInfoSection } from "../../../components/section/QuickInfoSection";
import { StatusBadge } from "../../../components/StatusBadge";
import { useAuthQuery } from "../../../hooks/useAuthQuery";
import { LandlordMaintenanceAPIs } from "../../../services/apis/landlord/LandlordMaintenanceAPIs";
import { getErrorMessage } from "../../../utils/ErrorHandling";
import { formatCurrency, formatDate } from "../../../utils/Formatter";
import {
  MAX_NUMERIC_VALUE,
  blockInvalidNumericKeys,
  validateNumberRange,
} from "../../../utils/validation";
import styles from "./LandlordMaintenanceDetailPage.module.css";

export const LandlordMaintenanceDetailPage: React.FC = () => {
  const { reqId } = useParams<{ reqId: string }>();
  const numericReqId = Number(reqId);

  const {
    data: request,
    loading,
    error,
    setData,
  } = useAuthQuery(
    (signal) => LandlordMaintenanceAPIs.getDetail(numericReqId, signal),
    [numericReqId],
    { enabled: Number.isFinite(numericReqId) && numericReqId > 0 }
  );

  const { data: serviceOrders } = useAuthQuery(
    (signal) => LandlordMaintenanceAPIs.getLinkableServiceOrders(numericReqId, signal),
    [numericReqId],
    { enabled: Number.isFinite(numericReqId) && numericReqId > 0 }
  );

  const [estimatedCost, setEstimatedCost] = useState("");
  const [startMethod, setStartMethod] = useState("");
  const [resolveTab, setResolveTab] = useState<"external" | "internal">("external");

  const [extAmount, setExtAmount] = useState("");
  const [extDescription, setExtDescription] = useState("");
  const [extMethod, setExtMethod] = useState("External Contractor");
  const [extMarkResolved, setExtMarkResolved] = useState(true);

  const [selectedOrderId, setSelectedOrderId] = useState("");
  const [intDescription, setIntDescription] = useState("");
  const [intMethod, setIntMethod] = useState("Internal Service Order");
  const [intMarkResolved, setIntMarkResolved] = useState(true);

  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const [actionSuccess, setActionSuccess] = useState("");
  const [confirmResolveOpen, setConfirmResolveOpen] = useState(false);

  useEffect(() => {
    if (!request) return;
    setEstimatedCost(request.estimatedCost != null ? String(request.estimatedCost) : "");
    setStartMethod(request.resolutionMethod || "");
    if (request.actualCost != null) setExtAmount(String(request.actualCost));
    if (request.serviceOrderId) {
      setSelectedOrderId(String(request.serviceOrderId));
      setResolveTab("internal");
    }
    if (!extDescription) {
      setExtDescription(`Maintenance repair: ${request.description}`.slice(0, 500));
    }
  }, [request]);

  const handleStartOrUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!request) return;
    setActionError("");
    setActionSuccess("");

    if (estimatedCost.trim()) {
      const err = validateNumberRange(estimatedCost, "Estimated Cost", 0.01, MAX_NUMERIC_VALUE);
      if (err) {
        setActionError(err);
        return;
      }
    }

    setBusy(true);
    try {
      const payload = {
        estimatedCost: estimatedCost.trim() ? Number(estimatedCost) : null,
        resolutionMethod: startMethod.trim() || null,
      };
      const updated =
        request.status === "Open"
          ? await LandlordMaintenanceAPIs.startWork(request.reqId, payload)
          : await LandlordMaintenanceAPIs.updateRequest(request.reqId, payload);
      setData(updated);
      setActionSuccess(
        request.status === "Open"
          ? "Maintenance request moved to In Progress."
          : "Estimate and resolution notes updated."
      );
    } catch (err) {
      setActionError(getErrorMessage(err, "Failed to update maintenance request."));
    } finally {
      setBusy(false);
    }
  };

  const validateAndOpenResolve = (e: React.FormEvent) => {
    e.preventDefault();
    setActionError("");
    setActionSuccess("");

    if (resolveTab === "external") {
      const amtErr = validateNumberRange(extAmount, "Repair Cost", 0.01, MAX_NUMERIC_VALUE, {
        required: true,
      });
      if (amtErr) {
        setActionError(amtErr);
        return;
      }
      if (extDescription.trim().length < 3) {
        setActionError("Please enter a repair expense description (at least 3 characters).");
        return;
      }
    } else if (!selectedOrderId) {
      setActionError("Please select a Landlord Service Order.");
      return;
    }

    setConfirmResolveOpen(true);
  };

  const executeResolve = async () => {
    if (!request) return;
    setBusy(true);
    setActionError("");
    setActionSuccess("");
    try {
      const res =
        resolveTab === "internal"
          ? await LandlordMaintenanceAPIs.resolveInternal(request.reqId, {
              serviceOrderId: Number(selectedOrderId),
              description: intDescription.trim() || null,
              resolutionMethod: intMethod.trim() || null,
              markResolved: intMarkResolved,
            })
          : await LandlordMaintenanceAPIs.resolveExternal(request.reqId, {
              amount: Number(extAmount),
              description: extDescription.trim(),
              resolutionMethod: extMethod.trim() || null,
              markResolved: extMarkResolved,
            });
      setData(res.request);
      setConfirmResolveOpen(false);
      setActionSuccess(
        `${res.message} (${formatCurrency(res.recordedAmount)} logged to Property Expenses)`
      );
    } catch (err) {
      setActionError(getErrorMessage(err, "Failed to record maintenance cost."));
      setConfirmResolveOpen(false);
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <Layout>
        <p className="subtitle">Loading maintenance request...</p>
      </Layout>
    );
  }

  if (!request) {
    return (
      <Layout
        banner={
          <SubBanner
            title="Maintenance Request"
            backTo="/landlord/maintenance"
            backLabel="Back to Maintenance Queue"
          />
        }
      >
        <div className="alert alert-error">{error || "Maintenance request not found."}</div>
      </Layout>
    );
  }

  const isClosed = request.status === "Closed";
  const selectedOrder = (serviceOrders ?? []).find((o) => String(o.orderId) === selectedOrderId);

  return (
    <Layout
      banner={
        <SubBanner
          title={request.propertyAddress}
          subtitle={`${request.district} · Tenant: ${request.tenantName}`}
          badge={<StatusBadge status={request.status} />}
          backTo="/landlord/maintenance"
          backLabel="Back to Maintenance Queue"
        />
      }
    >
      <PageSeo
        title={`Manage Maintenance — ${request.propertyAddress}`}
        description="Start maintenance work and record repair costs into Landlord Expenses."
      />

      {(error || actionError) && (
        <div className="alert alert-error">{actionError || error}</div>
      )}
      {actionSuccess && <div className="alert alert-success">{actionSuccess}</div>}

      <div className="contentGrid">
        <div className={styles.stack}>
          <LongSection title="Request Overview">
            <div className={styles.stack}>
              <div>
                <div className={styles.metaLabel}>Tenant Issue Description</div>
                <div className={styles.descriptionBox}>{request.description}</div>
              </div>

              <div className={styles.metaGrid}>
                <div className={styles.metaTile}>
                  <div className={styles.metaLabel}>Reported Date</div>
                  <strong>{formatDate(request.requestDate)}</strong>
                </div>
                <div className={styles.metaTile}>
                  <div className={styles.metaLabel}>Estimated Cost</div>
                  <strong>
                    {request.estimatedCost != null ? formatCurrency(request.estimatedCost) : "—"}
                  </strong>
                </div>
                <div className={styles.metaTile}>
                  <div className={styles.metaLabel}>Actual Cost</div>
                  <strong>
                    {request.actualCost != null ? formatCurrency(request.actualCost) : "—"}
                  </strong>
                </div>
                <div className={styles.metaTile}>
                  <div className={styles.metaLabel}>Recorded Landlord Expense</div>
                  <strong>
                    {request.recordedExpense > 0
                      ? formatCurrency(request.recordedExpense)
                      : "Not recorded yet"}
                  </strong>
                </div>
              </div>

              {request.expenseId && (
                <div className="alert alert-success" style={{ marginBottom: 0 }}>
                  Logged to Landlord Expenses ({request.expenseCategory || "Maintenance"} ·{" "}
                  {formatDate(request.expenseDate)}): <strong>{request.expenseDescription}</strong>{" "}
                  — <Link to="/landlord/expenses">Open Expenses Ledger</Link>
                </div>
              )}
            </div>
          </LongSection>

          {!isClosed && (
            <LongSection
              title={request.status === "Open" ? "1. Start Work & Estimate" : "Update Estimate"}
              subtitle="Optionally set an estimated cost before resolving"
            >
              <form onSubmit={handleStartOrUpdate} className={styles.formGrid}>
                <div className={styles.twoCols}>
                  <label>
                    Estimated Cost (EGP)
                    <input
                      type="number"
                      min={0.01}
                      max={MAX_NUMERIC_VALUE}
                      step="0.01"
                      placeholder="e.g., 500"
                      value={estimatedCost}
                      onKeyDown={(e) => blockInvalidNumericKeys(e, true)}
                      onChange={(e) => setEstimatedCost(e.target.value)}
                    />
                  </label>
                  <label>
                    Planned Method / Notes
                    <input
                      maxLength={200}
                      placeholder="e.g., Plumber inspection scheduled"
                      value={startMethod}
                      onChange={(e) => setStartMethod(e.target.value)}
                    />
                  </label>
                </div>
                <div>
                  <button type="submit" className="btn btn-outline" disabled={busy}>
                    {request.status === "Open" ? "Start Work (In Progress)" : "Save Estimate"}
                  </button>
                </div>
              </form>
            </LongSection>
          )}

          {!isClosed && (
            <LongSection
              title="2. Resolve & Record Cost to Landlord Expenses"
              subtitle="Invokes sp_Maintenance_RecordCost atomically to update Maintenance_Request and Expenses"
            >
              <div className={styles.modeTabs} role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={resolveTab === "external"}
                  className={`tab-btn${resolveTab === "external" ? " active" : ""}`}
                  onClick={() => setResolveTab("external")}
                >
                  External Contractor
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={resolveTab === "internal"}
                  className={`tab-btn${resolveTab === "internal" ? " active" : ""}`}
                  onClick={() => setResolveTab("internal")}
                >
                  Internal Service Order
                </button>
              </div>

              <form onSubmit={validateAndOpenResolve} className={styles.formGrid}>
                {resolveTab === "external" ? (
                  <>
                    <div className={styles.twoCols}>
                      <label>
                        Final Repair Cost (EGP) *
                        <input
                          type="number"
                          required
                          min={0.01}
                          max={MAX_NUMERIC_VALUE}
                          step="0.01"
                          placeholder="e.g., 750"
                          value={extAmount}
                          onKeyDown={(e) => blockInvalidNumericKeys(e, true)}
                          onChange={(e) => setExtAmount(e.target.value)}
                        />
                      </label>
                      <label>
                        Resolution Method
                        <input
                          maxLength={200}
                          placeholder="e.g., External Plumber"
                          value={extMethod}
                          onChange={(e) => setExtMethod(e.target.value)}
                        />
                      </label>
                    </div>
                    <label>
                      Expense Description *
                      <textarea
                        required
                        rows={3}
                        maxLength={500}
                        value={extDescription}
                        onChange={(e) => setExtDescription(e.target.value)}
                      />
                    </label>
                    <label className="checkbox-item">
                      <input
                        type="checkbox"
                        checked={extMarkResolved}
                        onChange={(e) => setExtMarkResolved(e.target.checked)}
                      />
                      <span>Mark maintenance request as Resolved</span>
                    </label>
                  </>
                ) : (
                  <>
                    <label>
                      Select Landlord Service Order *
                      <select
                        required
                        value={selectedOrderId}
                        onChange={(e) => setSelectedOrderId(e.target.value)}
                      >
                        <option value="">Choose a Service Order...</option>
                        {(serviceOrders ?? []).map((o) => (
                          <option key={o.orderId} value={o.orderId}>
                            {formatDate(o.orderDate)} — {o.packageSummary} ({formatCurrency(o.totalAmount)}) [{o.status}]
                          </option>
                        ))}
                      </select>
                      <span className="field-hint">
                        Need to place a new order first?{" "}
                        <Link to="/landlord/marketplace">Open Service Marketplace</Link>.
                      </span>
                    </label>

                    <label>
                      Resolution Method
                      <input
                        maxLength={200}
                        value={intMethod}
                        onChange={(e) => setIntMethod(e.target.value)}
                      />
                    </label>

                    <label>
                      Expense Note (Optional)
                      <textarea
                        rows={2}
                        maxLength={500}
                        placeholder="Optional custom description for the recorded Service Order expense..."
                        value={intDescription}
                        onChange={(e) => setIntDescription(e.target.value)}
                      />
                    </label>

                    <label className="checkbox-item">
                      <input
                        type="checkbox"
                        checked={intMarkResolved}
                        onChange={(e) => setIntMarkResolved(e.target.checked)}
                      />
                      <span>Mark maintenance request as Resolved</span>
                    </label>
                  </>
                )}

                <div>
                  <button type="submit" className="btn btn-success" disabled={busy}>
                    {busy ? "Recording..." : "Record Cost & Resolve"}
                  </button>
                </div>
              </form>
            </LongSection>
          )}
        </div>

        <QuickInfoSection
          title="Request Summary"
          items={[
            { label: "Status", value: <StatusBadge status={request.status} /> },
            { label: "Property", value: request.propertyAddress },
            { label: "District", value: request.district },
            { label: "Tenant", value: request.tenantName },
            { label: "Method", value: request.resolutionMethod || "—" },
            { label: "Resolved Date", value: formatDate(request.resolvedDate) },
          ]}
          footer={
            <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
              {request.leaseId && (
                <Link
                  to={`/landlord/leases/${request.leaseId}`}
                  className="btn btn-outline full-width"
                  style={{ textAlign: "center" }}
                >
                  View Lease Contract
                </Link>
              )}
              <Link
                to="/landlord/expenses"
                className="btn btn-outline full-width"
                style={{ textAlign: "center" }}
              >
                Open Property Expenses
              </Link>
            </div>
          }
        />
      </div>

      <ConfirmModal
        open={confirmResolveOpen}
        title="Record Maintenance Cost to Landlord Expenses?"
        message={
          resolveTab === "internal"
            ? `Link selected service order (${selectedOrder ? formatCurrency(selectedOrder.totalAmount) : "0 EGP"}) to this request and record it under your Landlord Expenses?`
            : `Record ${formatCurrency(Number(extAmount || 0))} as a Landlord Maintenance expense?`
        }
        confirmLabel="Confirm & Record Expense"
        variant="success"
        busy={busy}
        onCancel={() => setConfirmResolveOpen(false)}
        onConfirm={() => void executeResolve()}
      />
    </Layout>
  );
};
