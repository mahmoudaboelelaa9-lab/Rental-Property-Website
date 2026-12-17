import React from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { ErrorState } from "../../components/common/ErrorState";
import { PageSeo } from "../../components/common/PageSeo";
import { DetailPageSkeleton } from "../../components/skeleton";
import { StatusBadge } from "../../components/StatusBadge";
import { ROUTES } from "../../constants/routes";
import { useAuthQuery } from "../../hooks/useAuthQuery";
import { queryKeys } from "../../hooks/queryKeys";
import { propertiesApi } from "../../services/apis/shared/PropertyAPIs";
import { PropertyApplyForm } from "./components/PropertyApplyForm";
import { PropertyReviewsSection } from "./components/PropertyReviewsSection";
import { PropertyViewingForm } from "./components/PropertyViewingForm";
import styles from "./PropertyDetailsPage.module.css";

export const PropertyDetailsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user, isAuthenticated } = useAuth();
  const propertyId = Number(id);

  const {
    data: property,
    isPending,
    isError,
    error,
    refetch,
  } = useAuthQuery(
    (signal) => propertiesApi.getById(propertyId, signal),
    queryKeys.properties.detail(id ?? "0"),
    { enabled: Number.isFinite(propertyId) && propertyId > 0, requireAuth: false }
  );

  if (isPending && !property) {
    return (
      <div className={styles.pageContainer}>
        <PageSeo title="Property Details" />
        <DetailPageSkeleton label="Loading property details..." />
      </div>
    );
  }

  if (isError || !property) {
    return (
      <div className={styles.pageContainer}>
        <PageSeo title="Property Details" />
        <ErrorState
          error={error || "Property not found."}
          fallbackMessage="Failed to load property details."
          onRetry={refetch}
        />
        <div style={{ marginTop: "1rem" }}>
          <Link to={ROUTES.PROPERTIES} className="btn btn-outline">
            ← Back to Properties
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.pageContainer}>
      <PageSeo
        title={`${property.address} — ${property.district}`}
        description={`Rent in ${property.district} for ${property.price.toLocaleString()} EGP/month.`}
      />
      <div style={{ marginBottom: "1rem" }}>
        <Link to={ROUTES.PROPERTIES}>← Back to Available Properties</Link>
      </div>

      <div className="grid-two">
        <div className="card">
          <div className="property-card-top" style={{ marginBottom: "0.75rem" }}>
            <span className="district-tag">{property.district}</span>
            <StatusBadge status={property.status} />
          </div>

          <h2 style={{ marginBottom: "0.4rem" }}>{property.address}</h2>
          <div className="property-price" style={{ marginBottom: "1rem" }}>
            {property.price.toLocaleString()} EGP <span>/ month</span>
          </div>

          <div className="spec-boxes">
            <div className="spec-box">
              <strong>{property.roomsCount}</strong>
              <span>Rooms</span>
            </div>
            <div className="spec-box">
              <strong>{property.bathroomsCount}</strong>
              <span>Bathrooms</span>
            </div>
            <div className="spec-box">
              <strong>{property.size} m²</strong>
              <span>Size</span>
            </div>
            <div className="spec-box">
              <strong>{property.maxOccupants ?? "—"}</strong>
              <span>Max Occupants</span>
            </div>
          </div>

          <hr className="divider" />

          <h3>Description</h3>
          <p className="subtitle" style={{ marginTop: "0.4rem" }}>
            {property.description || "No description provided."}
          </p>

          <hr className="divider" />

          <h3>Amenities ({property.amenities.length})</h3>
          {property.amenities.length === 0 ? (
            <p className="subtitle" style={{ marginTop: "0.4rem" }}>
              No amenities listed for this property.
            </p>
          ) : (
            <div className="amenity-pills" style={{ marginTop: "0.65rem" }}>
              {property.amenities.map((a) => (
                <span key={a.amenityId} className="amenity-pill" title={a.description || ""}>
                  {a.name}
                </span>
              ))}
            </div>
          )}

          <hr className="divider" />

          <div className="profile-header" style={{ marginBottom: 0 }}>
            <div>
              <h3>Landlord</h3>
              <p style={{ marginTop: "0.2rem" }}>
                <strong>{property.landlordName}</strong>{" "}
                <span className="field-hint">(@{property.landlordUserName})</span>
              </p>
              {property.landlordPhone && (
                <p className="field-hint">Phone: {property.landlordPhone}</p>
              )}
              <div style={{ marginTop: "0.5rem" }}>
                <Link to={ROUTES.USER_PROFILE(property.landlordId)}>View Landlord Profile →</Link>
              </div>
            </div>
            <div className="rating-box">
              <div className="rating-score">★ {property.avgRating.toFixed(2)}</div>
              <div className="rating-count">{property.reviewCount} property reviews</div>
            </div>
          </div>

          <hr className="divider" />

          <PropertyReviewsSection
            propertyId={property.propertyId}
            fallbackCount={property.reviewCount}
            isTenant={user?.role === "Tenant"}
          />
        </div>

        <div
          style={{ display: "flex", flexDirection: "column", gap: "1.5rem", alignSelf: "start" }}
        >
          <PropertyApplyForm
            key={`apply-${property.propertyId}`}
            property={property}
            isAuthenticated={isAuthenticated}
            userRole={user?.role}
          />
          <PropertyViewingForm
            key={`viewing-${property.propertyId}`}
            property={property}
            isAuthenticated={isAuthenticated}
            userRole={user?.role}
          />
        </div>
      </div>
    </div>
  );
};
