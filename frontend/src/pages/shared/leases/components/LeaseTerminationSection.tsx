import React from "react";
import { Link } from "react-router-dom";
import { ROUTES } from "../../../../constants/routes";
import type { LeaseDetail } from "../../../../types/dtos/LeaseDtos";
import type { LeaseActionTarget } from "./LeaseTerminationModals";

interface LeaseTerminationSectionProps {
  lease: LeaseDetail;
  listPath: string;
  isAdmin: boolean;
  isLandlord: boolean;
  isTenant: boolean;
  onAction: (action: LeaseActionTarget) => void;
  onOpenTenantReview: () => void;
  onOpenLandlordRate: () => void;
}

export const LeaseTerminationSection: React.FC<LeaseTerminationSectionProps> = ({
  lease,
  listPath,
  isAdmin,
  isLandlord,
  isTenant,
  onAction,
  onOpenTenantReview,
  onOpenLandlordRate,
}) => {
  const isActive = lease.status === "Active";
  const isPendingTermination = lease.status === "Pending Termination";
  const isOngoing = isActive || isPendingTermination;

  const emitAction = (kind: LeaseActionTarget["kind"]) =>
    onAction({
      kind,
      leaseId: lease.leaseId,
      propertyAddress: lease.property.address,
    });

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Lease Contract Details</h2>
          <p className="subtitle">
            {lease.property.address} ({lease.property.district})
          </p>
        </div>
        <div className="action-row">
          {(isLandlord || isTenant) && isActive && (
            <button
              type="button"
              data-testid="lease-request-termination-btn"
              className="btn btn-warning"
              onClick={() => emitAction("request")}
            >
              Request Termination
            </button>
          )}
          {(isLandlord || isTenant) && isPendingTermination && (
            <button
              type="button"
              data-testid="lease-cancel-termination-btn"
              className="btn btn-outline"
              onClick={() => emitAction("cancel")}
            >
              Cancel Termination Request
            </button>
          )}
          {isAdmin && isPendingTermination && (
            <>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => emitAction("approve")}
              >
                Approve Termination
              </button>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => emitAction("reject")}
              >
                Reject Request
              </button>
            </>
          )}
          {isAdmin && isActive && (
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => emitAction("terminate")}
            >
              Terminate Lease
            </button>
          )}
          {isTenant && (
            <>
              <Link to={ROUTES.TENANT.INVOICES} className="btn btn-primary">
                Pay Invoices
              </Link>
              {isOngoing && (
                <Link
                  to={`${ROUTES.TENANT.MAINTENANCE_NEW}?leaseId=${lease.leaseId}`}
                  className="btn btn-outline"
                >
                  Report Maintenance Issue
                </Link>
              )}
              <Link
                to={ROUTES.TENANT.INSPECTION_BY_LEASE(lease.leaseId)}
                className="btn btn-outline"
              >
                Move-Out Settlement
              </Link>
              <Link
                to={`${ROUTES.TENANT.COMPLAINTS}?leaseId=${lease.leaseId}`}
                className="btn btn-outline"
              >
                File Complaint
              </Link>
              <button type="button" className="btn btn-outline" onClick={onOpenTenantReview}>
                Write Review
              </button>
            </>
          )}
          {isLandlord && (
            <>
              <Link
                to={`${ROUTES.LANDLORD.INSPECTIONS_NEW}?leaseId=${lease.leaseId}`}
                className="btn btn-outline"
              >
                Move-Out Inspection
              </Link>
              <Link
                to={`${ROUTES.LANDLORD.COMPLAINTS}?leaseId=${lease.leaseId}`}
                className="btn btn-outline"
              >
                File Complaint
              </Link>
              <button type="button" className="btn btn-outline" onClick={onOpenLandlordRate}>
                Rate Tenant
              </button>
            </>
          )}
          <Link to={listPath} className="btn btn-outline">
            ← Back to Leases
          </Link>
        </div>
      </div>

      {isPendingTermination && isLandlord && (
        <div className="alert alert-warning">
          <strong>Pending Termination — Awaiting Admin Approval.</strong> The property remains{" "}
          <strong>{lease.property.status || "Rented"}</strong> until an Admin reviews and approves
          your termination request.
        </div>
      )}

      {isPendingTermination && isAdmin && (
        <div className="alert alert-warning">
          <strong>Termination Request Pending Review.</strong> A lease party requested early
          termination of this lease. Approve to terminate and release the property, or reject to
          return the lease to Active.
        </div>
      )}

      {isPendingTermination && isTenant && (
        <div className="alert alert-warning">
          <strong>Termination request submitted — awaiting Admin approval.</strong> Your lease
          remains in effect until an Admin completes the review.
        </div>
      )}
    </>
  );
};
