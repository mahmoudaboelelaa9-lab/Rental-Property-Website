import React, { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../../../contexts/AuthContext";
import { ErrorState } from "../../../components/common/ErrorState";
import { PageSeo } from "../../../components/common/PageSeo";
import { DetailPageSkeleton } from "../../../components/skeleton";
import { ROUTES } from "../../../constants/routes";
import { useAuthQuery } from "../../../hooks/useAuthQuery";
import { useToast } from "../../../hooks/useToast";
import { queryKeys } from "../../../hooks/queryKeys";
import { RateTenantModal } from "../../landlord/reviews/RateTenantModal";
import { SubmitReviewModal } from "../../tenant/reviews/SubmitReviewModal";
import { LandlordReviewAPIs } from "../../../services/apis/landlord/LandlordReviewAPIs";
import { TenantReviewAPIs } from "../../../services/apis/tenant/TenantReviewAPIs";
import type {
  LandlordReviewItem,
  PropertyReviewItem,
  TenantReviewItem,
} from "../../../types/dtos/ReviewDtos";
import { leasesApi } from "../../../services/apis/shared/LeaseAPIs";
import { LeaseAdminEditModal } from "./components/LeaseAdminEditModal";
import { LeaseCoOccupantsSection } from "./components/LeaseCoOccupantsSection";
import { LeaseSummarySection } from "./components/LeaseSummarySection";
import {
  LeaseTerminationModals,
  type LeaseActionTarget,
} from "./components/LeaseTerminationModals";
import { LeaseTerminationSection } from "./components/LeaseTerminationSection";
import styles from "./LeaseDetailsPage.module.css";

export const LeaseDetailsPage: React.FC = () => {
  const { leaseId } = useParams<{ leaseId: string }>();
  const { user } = useAuth();
  const toast = useToast();

  const isAdmin = user?.role === "Admin";
  const isLandlord = user?.role === "Landlord";
  const isTenant = user?.role === "Tenant";
  const listPath = isAdmin
    ? ROUTES.ADMIN.LEASES
    : isLandlord
      ? ROUTES.LANDLORD.LEASES
      : ROUTES.TENANT.LEASES;

  const numericLeaseId = Number(leaseId);
  const {
    data: lease,
    isPending,
    isError,
    error,
    refetch,
  } = useAuthQuery(
    (signal) => leasesApi.getById(numericLeaseId, signal),
    queryKeys.leases.detail(leaseId ?? "0"),
    { enabled: Number.isFinite(numericLeaseId) && numericLeaseId > 0 }
  );

  const [pendingAction, setPendingAction] = useState<LeaseActionTarget | null>(null);
  const [adminEditOpen, setAdminEditOpen] = useState(false);

  const [tenantReviewModalOpen, setTenantReviewModalOpen] = useState(false);
  const [existingPropReview, setExistingPropReview] = useState<PropertyReviewItem | null>(null);
  const [existingLandlordReview, setExistingLandlordReview] = useState<LandlordReviewItem | null>(
    null
  );

  const [rateTenantModalOpen, setRateTenantModalOpen] = useState(false);
  const [existingTenantRating, setExistingTenantRating] = useState<TenantReviewItem | null>(null);

  const openTenantWriteReview = async () => {
    if (!lease) return;
    try {
      const overview = await TenantReviewAPIs.getMyOverview();
      setExistingPropReview(
        overview.propertyReviews.find((r) => r.propertyId === lease.property.propertyId) ?? null
      );
      setExistingLandlordReview(
        overview.landlordReviews.find((r) => r.landlordId === lease.property.landlordId) ?? null
      );
    } catch {
      setExistingPropReview(null);
      setExistingLandlordReview(null);
    }
    setTenantReviewModalOpen(true);
  };

  const openLandlordRateTenant = async () => {
    if (!lease) return;
    try {
      const summary = await LandlordReviewAPIs.getTenantReviews(lease.tenantId, {
        page: 1,
        pageSize: 1,
      });
      setExistingTenantRating(summary.myReview ?? null);
    } catch {
      setExistingTenantRating(null);
    }
    setRateTenantModalOpen(true);
  };

  if (isPending && !lease) {
    return (
      <div className={styles.pageContainer}>
        <PageSeo title="Lease Contract Details" />
        <DetailPageSkeleton label="Loading lease contract..." />
      </div>
    );
  }

  if (isError || !lease) {
    return (
      <div className={styles.pageContainer}>
        <PageSeo title="Lease Contract Details" />
        <ErrorState
          error={error || "Lease not found."}
          fallbackMessage="Failed to load lease details."
          onRetry={refetch}
        />
        <div style={{ marginTop: "1rem" }}>
          <Link to={listPath} className="btn btn-outline">
            ← Back to Leases
          </Link>
        </div>
      </div>
    );
  }

  const isOngoing = lease.status === "Active" || lease.status === "Pending Termination";
  const canEditOccupants = isOngoing && (isTenant || isLandlord || isAdmin);

  return (
    <div className={styles.pageContainer}>
      <PageSeo title={`Lease #${lease.leaseId} — ${lease.property.address}`} />

      <LeaseTerminationSection
        lease={lease}
        listPath={listPath}
        isAdmin={isAdmin}
        isLandlord={isLandlord}
        isTenant={isTenant}
        onAction={setPendingAction}
        onOpenTenantReview={() => void openTenantWriteReview()}
        onOpenLandlordRate={() => void openLandlordRateTenant()}
      />

      <div className="grid-two">
        <LeaseSummarySection
          lease={lease}
          isAdmin={isAdmin}
          isOngoing={isOngoing}
          onOpenAdminEdit={() => setAdminEditOpen(true)}
        />

        <LeaseCoOccupantsSection lease={lease} canEditOccupants={canEditOccupants} />
      </div>

      <LeaseTerminationModals target={pendingAction} onClose={() => setPendingAction(null)} />

      <LeaseAdminEditModal
        open={adminEditOpen}
        lease={lease}
        onClose={() => setAdminEditOpen(false)}
      />

      <SubmitReviewModal
        open={tenantReviewModalOpen}
        propertyId={lease.property.propertyId}
        propertyAddress={lease.property.address}
        landlordId={lease.property.landlordId}
        landlordName={lease.property.landlordName}
        existingPropertyReview={existingPropReview}
        existingLandlordReview={existingLandlordReview}
        onSuccess={(msg) => toast.success(msg)}
        onClose={() => setTenantReviewModalOpen(false)}
      />

      <RateTenantModal
        open={rateTenantModalOpen}
        tenantId={lease.tenantId}
        tenantName={lease.tenantName}
        existingReview={existingTenantRating}
        onSuccess={(msg) => toast.success(msg)}
        onClose={() => setRateTenantModalOpen(false)}
      />
    </div>
  );
};
