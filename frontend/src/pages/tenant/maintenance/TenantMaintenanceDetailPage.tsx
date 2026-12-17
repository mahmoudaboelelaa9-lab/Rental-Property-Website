import React, { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { SubBanner } from "../../../components/banner/SubBanner";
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
import { TenantMaintenanceAPIs } from "../../../services/apis/tenant/TenantMaintenanceAPIs";
import { getErrorMessage } from "../../../utils/ErrorHandling";
import { formatCurrency, formatDate } from "../../../utils/Formatter";
import styles from "./TenantMaintenanceDetailPage.module.css";

export const TenantMaintenanceDetailPage: React.FC = () => {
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
    (signal) => TenantMaintenanceAPIs.getDetail(numericReqId, signal),
    queryKeys.maintenance.detail(numericReqId),
    { enabled: Number.isFinite(numericReqId) && numericReqId > 0 }
  );

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const [actionError, setActionError] = useState("");

  const handleClose = async () => {
    if (!request) return;
    setClosing(true);
    setActionError("");
    try {
      const updated = await TenantMaintenanceAPIs.closeRequest(request.reqId);
      setData(updated);
      setConfirmOpen(false);
      await queryClient.invalidateQueries({ queryKey: queryKeys.maintenance.all });
      toast.success("Maintenance request confirmed and marked Closed.");
    } catch (err) {
      setActionError(getErrorMessage(err, "Failed to close maintenance request."));
    } finally {
      setClosing(false);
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
            backTo="/tenant/maintenance"
            backLabel="Back to My Maintenance"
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

  return (
    <Layout
      banner={
        <SubBanner
          title={request.propertyAddress}
          subtitle={`${request.district} · Landlord: ${request.landlordName}`}
          badge={<StatusBadge status={request.status} />}
          backTo="/tenant/maintenance"
          backLabel="Back to My Maintenance"
          primaryAction={
            request.status === "Resolved"
              ? {
                  label: "Confirm & Close Request",
                  onClick: () => setConfirmOpen(true),
                }
              : undefined
          }
        />
      }
    >
      <PageSeo
        title={`Maintenance — ${request.propertyAddress}`}
        description="View maintenance request status and repair resolution details."
      />

      {actionError && (
        <div className="alert alert-error" role="alert">
          {actionError}
        </div>
      )}

      <div className="contentGrid">
        <LongSection title="Issue & Repair Progress">
          <div className={styles.detailBody}>
            <div>
              <div className={styles.metaLabel}>Reported Description</div>
              <div className={styles.descriptionBox}>{request.description}</div>
            </div>

            <div className={styles.metaGrid}>
              <div className={styles.metaTile}>
                <div className={styles.metaLabel}>Reported Date</div>
                <strong>{formatDate(request.requestDate)}</strong>
              </div>
              <div className={styles.metaTile}>
                <div className={styles.metaLabel}>Resolution Method</div>
                <strong>{request.resolutionMethod || "Pending assignment"}</strong>
              </div>
              <div className={styles.metaTile}>
                <div className={styles.metaLabel}>Estimated Cost</div>
                <strong>
                  {request.estimatedCost != null ? formatCurrency(request.estimatedCost) : "—"}
                </strong>
              </div>
              <div className={styles.metaTile}>
                <div className={styles.metaLabel}>Resolved Date</div>
                <strong>{formatDate(request.resolvedDate)}</strong>
              </div>
            </div>

            {request.serviceOrderPackages.length > 0 && (
              <div>
                <div className={styles.metaLabel}>Service Packages Used</div>
                <ul style={{ paddingLeft: "1.25rem", margin: "0.35rem 0 0" }}>
                  {request.serviceOrderPackages.map((pkg) => (
                    <li key={pkg}>{pkg}</li>
                  ))}
                </ul>
              </div>
            )}

            {request.status === "Resolved" && (
              <div className="alert alert-success" style={{ marginBottom: 0 }}>
                Your landlord marked this repair as <strong>Resolved</strong>. Once you verify
                everything works properly, click <strong>Confirm & Close Request</strong> above.
              </div>
            )}
          </div>
        </LongSection>

        <QuickInfoSection
          title="Summary"
          items={[
            { label: "Status", value: <StatusBadge status={request.status} /> },
            { label: "Property", value: request.propertyAddress },
            { label: "District", value: request.district },
            { label: "Landlord", value: request.landlordName },
            { label: "Reported", value: formatDate(request.requestDate) },
            { label: "Resolved", value: formatDate(request.resolvedDate) },
          ]}
          footer={
            request.leaseId ? (
              <Link
                to={`/leases/${request.leaseId}`}
                className="btn btn-outline full-width"
                style={{ textAlign: "center" }}
              >
                View Lease Contract
              </Link>
            ) : undefined
          }
        />
      </div>

      <ConfirmModal
        open={confirmOpen}
        title="Confirm Repair & Close Request?"
        message="Confirm that the maintenance issue has been resolved satisfactorily. Closing this request marks it complete."
        confirmLabel="Confirm & Close"
        variant="success"
        busy={closing}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => void handleClose()}
      />
    </Layout>
  );
};
