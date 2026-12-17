import React from "react";
import { Link } from "react-router-dom";
import { StatusBadge } from "../../../../components/StatusBadge";
import { ROUTES } from "../../../../constants/routes";
import type { LeaseDetail } from "../../../../types/dtos/LeaseDtos";

interface LeaseSummarySectionProps {
  lease: LeaseDetail;
  isAdmin: boolean;
  isOngoing: boolean;
  onOpenAdminEdit: () => void;
}

export const LeaseSummarySection: React.FC<LeaseSummarySectionProps> = ({
  lease,
  isAdmin,
  isOngoing,
  onOpenAdminEdit,
}) => {
  return (
    <div className="card">
      <div className="property-card-top" style={{ marginBottom: "0.75rem" }}>
        <span className="district-tag">{lease.property.district}</span>
        <StatusBadge status={lease.status} />
      </div>

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "0.5rem",
          flexWrap: "wrap",
        }}
      >
        <h3 style={{ margin: 0 }}>Contract Summary</h3>
        {isAdmin && isOngoing && (
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={onOpenAdminEdit}
            data-testid="open-admin-lease-edit"
          >
            Edit Lease Terms
          </button>
        )}
      </div>

      <div className="form" style={{ marginTop: "0.75rem" }}>
        <p>
          <strong>Property:</strong>{" "}
          <Link to={ROUTES.PROPERTY_DETAIL(lease.property.propertyId)}>
            {lease.property.address}
          </Link>
          {lease.property.status && (
            <>
              {" "}
              <StatusBadge status={lease.property.status} />
            </>
          )}
        </p>
        <p>
          <strong>Tenant:</strong>{" "}
          <Link to={ROUTES.USER_PROFILE(lease.tenantId)}>{lease.tenantName}</Link>
        </p>
        <p>
          <strong>Landlord:</strong>{" "}
          <Link to={ROUTES.USER_PROFILE(lease.property.landlordId)}>
            {lease.property.landlordName}
          </Link>
        </p>
        <p>
          <strong>Lease Period:</strong> {lease.startDate} to {lease.endDate}
        </p>
        <p>
          <strong>Monthly Rent:</strong>{" "}
          {lease.monthlyRent != null ? `${lease.monthlyRent.toLocaleString()} EGP` : "—"}
        </p>
        <p>
          <strong>Security Deposit:</strong>{" "}
          {lease.securityDeposit != null
            ? `${lease.securityDeposit.toLocaleString()} EGP`
            : "0 EGP"}
        </p>
        <p>
          <strong>Max Occupants Allowed:</strong> {lease.property.maxOccupants ?? "Unlimited"}
        </p>
        <p>
          <strong>Terms & Conditions:</strong> {lease.termsAndConditions || "—"}
        </p>
      </div>
    </div>
  );
};
