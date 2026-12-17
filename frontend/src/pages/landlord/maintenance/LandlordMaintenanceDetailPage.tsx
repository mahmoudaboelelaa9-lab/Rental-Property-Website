import React, { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { SubBanner } from "../../../components/banner/SubBanner";
import { ErrorState } from "../../../components/common/ErrorState";
import { PageSeo } from "../../../components/common/PageSeo";
import { Layout } from "../../../components/layout/Layout";
import { LongSection } from "../../../components/section/LongSection";
import { QuickInfoSection } from "../../../components/section/QuickInfoSection";
import { DetailPageSkeleton } from "../../../components/skeleton";
import { StatusBadge } from "../../../components/StatusBadge";
import { useAuthQuery } from "../../../hooks/useAuthQuery";
import { useToast } from "../../../hooks/useToast";
import { queryClient } from "../../../hooks/queryClient";
import { queryKeys } from "../../../hooks/queryKeys";
import { LandlordMaintenanceAPIs } from "../../../services/apis/landlord/LandlordMaintenanceAPIs";
import { getErrorMessage } from "../../../utils/ErrorHandling";
import { formatCurrency, formatDate } from "../../../utils/Formatter";
import styles from "./LandlordMaintenanceDetailPage.module.css";
import {
  MaintenanceResolutionPanel,
  type PendingResolveSubmission,
} from "./components/MaintenanceResolutionPanel";
import { MaintenanceStatusForm } from "./components/MaintenanceStatusForm";

export const LandlordMaintenanceDetailPage: React.FC = () => {
  const { reqId } = useParams<{ reqId: string }>();
  const numericReqId = Number(reqId);
  const toast = useToast();

  const {
    data: request,
    isPending,
    isError,
    parsedError,
    refetch,
    setData,
  } = useAuthQuery(
    (signal) => LandlordMaintenanceAPIs.getDetail(numericReqId, signal),
    queryKeys.maintenance.detail(numericReqId),
    { enabled: Number.isFinite(numericReqId) && numericReqId > 0 }
  );

  const { data: serviceOrders } = useAuthQuery(
    (signal) => LandlordMaintenanceAPIs.getLinkableServiceOrders(numericReqId, signal),
    [...queryKeys.maintenance.landlordOrders(), numericReqId],
    { enabled: Number.isFinite(numericReqId) && numericReqId > 0 }
  );

  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");

  const handleSaveEstimate = async (payload: {
    estimatedCost: number | null;
    resolutionMethod: string | null;
  }) => {
    if (!request) return;
    setActionError("");
    setBusy(true);
    try {
      const updated =
        request.status === "Open"
          ? await LandlordMaintenanceAPIs.startWork(request.reqId, payload)
          : await LandlordMaintenanceAPIs.updateRequest(request.reqId, payload);
      setData(updated);
      await queryClient.invalidateQueries({ queryKey: queryKeys.maintenance.all });
      toast.success(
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

  const handleResolve = async (submission: PendingResolveSubmission) => {
    if (!request) return;
    setBusy(true);
    setActionError("");
    try {
      const res =
        submission.kind === "internal"
          ? await LandlordMaintenanceAPIs.resolveInternal(request.reqId, {
              serviceOrderId: submission.serviceOrderId,
              description: submission.description,
              resolutionMethod: submission.resolutionMethod,
              markResolved: submission.markResolved,
            })
          : await LandlordMaintenanceAPIs.resolveExternal(request.reqId, {
              amount: submission.amount,
              description: submission.description,
              resolutionMethod: submission.resolutionMethod,
              markResolved: submission.markResolved,
            });
      setData(res.request);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.maintenance.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.expenses.all }),
      ]);
      toast.success(
        `${res.message} (${formatCurrency(res.recordedAmount)} logged to Property Expenses)`
      );
    } catch (err) {
      setActionError(getErrorMessage(err, "Failed to record maintenance cost."));
    } finally {
      setBusy(false);
    }
  };

  if (isPending) {
    return (
      <Layout>
        <DetailPageSkeleton showStats={false} label="Loading maintenance request..." />
      </Layout>
    );
  }

  if (isError || !request) {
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
        <ErrorState
          error={parsedError ?? "Maintenance request not found."}
          onRetry={() => void refetch()}
        />
      </Layout>
    );
  }

  const isClosed = request.status === "Closed";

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

      {actionError && (
        <div className="alert alert-error" role="alert">
          {actionError}
        </div>
      )}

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
            <MaintenanceStatusForm
              key={`${request.reqId}-${request.status}-${request.estimatedCost ?? "none"}`}
              request={request}
              busy={busy}
              onSave={handleSaveEstimate}
            />
          )}

          {!isClosed && (
            <MaintenanceResolutionPanel
              key={`${request.reqId}-resolve-${request.serviceOrderId ?? "ext"}`}
              request={request}
              serviceOrders={serviceOrders ?? []}
              busy={busy}
              onResolve={handleResolve}
            />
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
    </Layout>
  );
};
