import React from "react";
import { BaseModal } from "../../../../components/modal/BaseModal";
import { StatusBadge } from "../../../../components/StatusBadge";
import type { PropertyItem } from "../../../../types/dtos/PropertyDtos";

interface AdminPropertyInspectModalProps {
  property: PropertyItem | null;
  onClose: () => void;
  onApprove: (property: PropertyItem) => void;
  onReject: (property: PropertyItem) => void;
}

export const AdminPropertyInspectModal: React.FC<AdminPropertyInspectModalProps> = ({
  property,
  onClose,
  onApprove,
  onReject,
}) => {
  return (
    <BaseModal
      open={property !== null}
      title={property?.address ?? ""}
      subtitle={property ? `${property.district} · Landlord: ${property.landlordName}` : undefined}
      titleId="inspect-property-title"
      size="lg"
      onClose={onClose}
    >
      {property && (
        <div>
          <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: "0.75rem" }}>
            <StatusBadge status={property.status} />
          </div>

          <div className="spec-boxes">
            <div className="spec-box">
              <strong>{property.price.toLocaleString()} EGP</strong>
              <span>Monthly Rent</span>
            </div>
            <div className="spec-box">
              <strong>
                {property.roomsCount}R / {property.bathroomsCount}B
              </strong>
              <span>Layout</span>
            </div>
            <div className="spec-box">
              <strong>{property.size} m²</strong>
              <span>Area</span>
            </div>
            <div className="spec-box">
              <strong>{property.maxOccupants ?? "Unlimited"}</strong>
              <span>Max Occupants</span>
            </div>
          </div>

          <p style={{ marginTop: "0.85rem" }}>
            <strong>Description:</strong> {property.description || "No description provided."}
          </p>

          <div style={{ marginTop: "0.75rem" }}>
            <strong>Amenities ({property.amenities.length}):</strong>
            {property.amenities.length === 0 ? (
              <p className="field-hint">None specified</p>
            ) : (
              <div className="amenity-pills" style={{ marginTop: "0.4rem" }}>
                {property.amenities.map((a) => (
                  <span key={a.amenityId} className="amenity-pill">
                    {a.name}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="modal-actions" style={{ marginTop: "1.25rem" }}>
            {property.status === "Pending Approval" && (
              <>
                <button
                  type="button"
                  className="btn btn-success"
                  onClick={() => onApprove(property)}
                >
                  Approve Listing
                </button>
                <button type="button" className="btn btn-danger" onClick={() => onReject(property)}>
                  Reject Listing
                </button>
              </>
            )}
            <button type="button" className="btn btn-outline" onClick={onClose}>
              Close
            </button>
          </div>
        </div>
      )}
    </BaseModal>
  );
};
