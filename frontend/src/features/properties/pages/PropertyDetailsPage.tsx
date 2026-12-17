import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { extractErrorMessage } from "../../../api/axiosClient";
import { useAuth } from "../../../auth/AuthContext";
import { Pagination } from "../../../components/common/Pagination";
import { StatusBadge } from "../../../components/StatusBadge";
import { PropertyAPIs } from "../../../services/apis/shared/PropertyAPIs";
import type { PropertyReviewsSummary } from "../../../types/dtos/ReviewDtos";
import { formatDateTime } from "../../../utils/Formatter";
import {
  blockInvalidNumericKeys,
  getLocalTodayStr,
  getNextMinuteTimeStr,
  isViewingDateTimeInPastOrNow,
  MAX_NUMERIC_VALUE,
  validateNumberRange,
} from "../../../utils/validation";
import { applicationsApi } from "../../applications/api";
import { viewingsApi } from "../../viewings/api";
import { propertiesApi } from "../api";
import type { PropertyItem } from "../types";

const infoBoxStyle: React.CSSProperties = {
  background: "var(--accent-soft-bg)",
  color: "var(--accent-soft-text)",
  border: "1px solid var(--accent-soft-border)",
  marginBottom: 0,
};

export const PropertyDetailsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user, isAuthenticated } = useAuth();

  const [property, setProperty] = useState<PropertyItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Reviews state
  const [reviewsSummary, setReviewsSummary] = useState<PropertyReviewsSummary | null>(null);
  const [reviewsPage, setReviewsPage] = useState(1);
  const [reviewsLoading, setReviewsLoading] = useState(false);

  // Viewing state
  const [viewingDate, setViewingDate] = useState("");
  const [viewingTime, setViewingTime] = useState("14:00");
  const [feedbackNotes, setFeedbackNotes] = useState("");
  const [booking, setBooking] = useState(false);
  const [bookingError, setBookingError] = useState("");
  const [bookingSuccess, setBookingSuccess] = useState("");

  // Application state
  const [moveInDate, setMoveInDate] = useState("");
  const [monthlyRent, setMonthlyRent] = useState("");
  const [notes, setNotes] = useState("");
  const [applying, setApplying] = useState(false);
  const [applyError, setApplyError] = useState("");
  const [applySuccess, setApplySuccess] = useState("");

  const todayStr = getLocalTodayStr();
  const minTimeForSelectedDate =
    viewingDate === todayStr ? getNextMinuteTimeStr() : undefined;

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    setError("");
    propertiesApi
      .getById(Number(id))
      .then((data) => {
        setProperty(data);
        setMonthlyRent(String(data.price));
        setReviewsPage(1);
      })
      .catch((err) => setError(extractErrorMessage(err, "Failed to load property details.")))
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    if (!id) return;
    const numericId = Number(id);
    if (!Number.isFinite(numericId) || numericId <= 0) return;

    const controller = new AbortController();
    setReviewsLoading(true);
    PropertyAPIs.getPropertyReviews(numericId, { page: reviewsPage, pageSize: 5 }, controller.signal)
      .then(setReviewsSummary)
      .catch(() => {})
      .finally(() => setReviewsLoading(false));

    return () => controller.abort();
  }, [id, reviewsPage]);

  const handleBookViewing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!property) return;

    setBookingError("");
    setBookingSuccess("");

    const currentToday = getLocalTodayStr();
    if (!viewingDate || viewingDate < currentToday) {
      setBookingError("Viewing date and time must be in the future.");
      return;
    }

    if (!viewingTime || isViewingDateTimeInPastOrNow(viewingDate, viewingTime)) {
      setBookingError("Viewing date and time must be in the future. Please choose a later time.");
      return;
    }

    setBooking(true);
    try {
      await viewingsApi.schedule({
        propertyId: property.propertyId,
        viewingDate,
        viewingTime,
        feedbackNotes: feedbackNotes.trim() || undefined,
      });
      setBookingSuccess("Viewing scheduled successfully!");
      setViewingDate("");
      setFeedbackNotes("");
    } catch (err) {
      setBookingError(extractErrorMessage(err, "Failed to schedule viewing."));
    } finally {
      setBooking(false);
    }
  };

  const handleApplyToRent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!property) return;

    setApplyError("");
    setApplySuccess("");

    const rentErr = validateNumberRange(
      monthlyRent,
      "Proposed monthly rent",
      1,
      MAX_NUMERIC_VALUE,
      { required: true }
    );
    if (rentErr) {
      setApplyError(rentErr);
      return;
    }

    const numericRent = Number(monthlyRent);
    if (moveInDate && moveInDate < getLocalTodayStr()) {
      setApplyError("Move-in date cannot be in the past.");
      return;
    }

    setApplying(true);
    try {
      await applicationsApi.create({
        propertyId: property.propertyId,
        moveInDate: moveInDate || null,
        monthlyRent: numericRent,
        notes: notes.trim() || null,
      });
      setApplySuccess("Rental application submitted successfully!");
      setMoveInDate("");
      setNotes("");
    } catch (err) {
      setApplyError(extractErrorMessage(err, "Failed to submit rental application."));
    } finally {
      setApplying(false);
    }
  };

  if (loading) {
    return (
      <div className="page-container">
        <p>Loading property details...</p>
      </div>
    );
  }

  if (error || !property) {
    return (
      <div className="page-container">
        <div className="alert alert-error">{error || "Property not found."}</div>
        <Link to="/properties" className="btn btn-outline">
          ← Back to Properties
        </Link>
      </div>
    );
  }

  return (
    <div className="page-container">
      <div style={{ marginBottom: "1rem" }}>
        <Link to="/properties">← Back to Available Properties</Link>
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
                <Link to={`/users/${property.landlordId}`}>View Landlord Profile →</Link>
              </div>
            </div>
            <div className="rating-box">
              <div className="rating-score">★ {property.avgRating.toFixed(2)}</div>
              <div className="rating-count">{property.reviewCount} property reviews</div>
            </div>
          </div>

          <hr className="divider" />

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "0.5rem",
              marginBottom: "0.75rem",
            }}
          >
            <h3 style={{ margin: 0 }}>
              Verified Tenant Reviews ({reviewsSummary?.reviewCount ?? property.reviewCount})
            </h3>
            {user?.role === "Tenant" && (
              <Link to="/tenant/reviews" className="btn btn-outline btn-sm">
                Manage My Reviews →
              </Link>
            )}
          </div>

          {reviewsLoading ? (
            <p className="subtitle">Loading property reviews...</p>
          ) : !reviewsSummary || reviewsSummary.reviews.items.length === 0 ? (
            <p className="subtitle" style={{ margin: 0 }}>
              No tenant reviews have been submitted for this property yet.
            </p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
              {reviewsSummary.reviews.items.map((rev) => (
                <div
                  key={`${rev.propertyId}-${rev.tenantId}`}
                  style={{
                    padding: "0.85rem 1rem",
                    border: "1px solid var(--border-color)",
                    borderRadius: "10px",
                    background: "var(--surface-muted-color)",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: "0.5rem",
                      flexWrap: "wrap",
                    }}
                  >
                    <strong>{rev.tenantName}</strong>
                    <span style={{ color: "#d97706", fontWeight: 700 }}>
                      ★ {rev.rate} / 5{" "}
                      <span className="field-hint" style={{ fontWeight: 400 }}>
                        · {formatDateTime(rev.createdAt)}
                      </span>
                    </span>
                  </div>
                  {rev.comment && (
                    <p style={{ margin: "0.4rem 0 0", fontSize: "0.92rem" }}>{rev.comment}</p>
                  )}
                </div>
              ))}

              {reviewsSummary.reviews.totalPages > 1 && (
                <Pagination
                  page={reviewsSummary.reviews.page}
                  totalPages={reviewsSummary.reviews.totalPages}
                  totalCount={reviewsSummary.reviews.totalCount}
                  pageSize={reviewsSummary.reviews.pageSize}
                  pageSizeOptions={[5]}
                  onPageChange={setReviewsPage}
                />
              )}
            </div>
          )}
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem", alignSelf: "start" }}>
          <div className="card">
            <h3>Apply to Rent This Property</h3>
            <p className="subtitle">Submit a formal rental application to the landlord</p>

            {!isAuthenticated ? (
              <div>
                <p className="subtitle" style={{ marginBottom: "1rem" }}>
                  Please log in as a <strong>Tenant</strong> to apply for this property.
                </p>
                <Link
                  to="/login"
                  className="btn btn-primary full-width"
                  style={{ display: "block", textAlign: "center" }}
                >
                  Go to Login
                </Link>
              </div>
            ) : user?.role !== "Tenant" ? (
              <div className="alert" style={infoBoxStyle}>
                Logged in as <strong>{user?.role}</strong>. Only Tenants can submit rental applications.
                {user?.role === "Landlord" && (
                  <div style={{ marginTop: "0.5rem" }}>
                    <Link to="/landlord/applications" style={{ fontWeight: 600 }}>
                      View Incoming Applications →
                    </Link>
                  </div>
                )}
              </div>
            ) : property.status !== "Available" ? (
              <div className="alert alert-error" style={{ marginBottom: 0 }}>
                This property is currently <strong>{property.status}</strong> and is not accepting rental applications.
              </div>
            ) : (
              <form onSubmit={handleApplyToRent} className="form" noValidate>
                {applyError && <div className="alert alert-error">{applyError}</div>}
                {applySuccess && (
                  <div className="alert alert-success">
                    {applySuccess}{" "}
                    <Link to="/applications" style={{ fontWeight: 600 }}>
                      View My Applications →
                    </Link>
                  </div>
                )}

                <label>
                  Preferred Move-In Date
                  <input
                    type="date"
                    min={todayStr}
                    value={moveInDate}
                    onChange={(e) => setMoveInDate(e.target.value)}
                  />
                </label>

                <label>
                  Proposed Monthly Rent (EGP)
                  <input
                    type="number"
                    min={1}
                    max={MAX_NUMERIC_VALUE}
                    step="0.01"
                    required
                    value={monthlyRent}
                    onKeyDown={(e) => blockInvalidNumericKeys(e, true)}
                    onChange={(e) => setMonthlyRent(e.target.value)}
                  />
                  <span className="field-hint">
                    Allowed range: 1 to {MAX_NUMERIC_VALUE.toLocaleString()} EGP.
                  </span>
                </label>

                <label>
                  Notes (Optional)
                  <textarea
                    rows={2}
                    maxLength={500}
                    placeholder="Introduce yourself or share move-in details..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </label>

                <button type="submit" className="btn btn-primary full-width" disabled={applying}>
                  {applying ? "Submitting..." : "Submit Rental Application"}
                </button>
              </form>
            )}
          </div>

          <div className="card">
            <h3>Schedule a Property Viewing</h3>
            <p className="subtitle">Book an appointment to inspect this unit in person</p>

            {!isAuthenticated ? (
              <div>
                <p className="subtitle" style={{ marginBottom: "1rem" }}>
                  Please log in as a <strong>Tenant</strong> to schedule a viewing.
                </p>
                <Link
                  to="/login"
                  className="btn btn-primary full-width"
                  style={{ display: "block", textAlign: "center" }}
                >
                  Go to Login
                </Link>
              </div>
            ) : user?.role !== "Tenant" ? (
              <div className="alert" style={infoBoxStyle}>
                Logged in as <strong>{user?.role}</strong>. Only Tenants can schedule property viewings.
              </div>
            ) : property.status !== "Available" ? (
              <div className="alert alert-error" style={{ marginBottom: 0 }}>
                This property is currently <strong>{property.status}</strong> and cannot be booked for viewing.
              </div>
            ) : (
              <form onSubmit={handleBookViewing} className="form" noValidate>
                {bookingError && <div className="alert alert-error">{bookingError}</div>}
                {bookingSuccess && (
                  <div className="alert alert-success">
                    {bookingSuccess}{" "}
                    <Link to="/viewings" style={{ fontWeight: 600 }}>
                      View My Appointments →
                    </Link>
                  </div>
                )}

                <label>
                  Viewing Date
                  <input
                    type="date"
                    min={todayStr}
                    required
                    value={viewingDate}
                    onChange={(e) => {
                      const nextDate = e.target.value;
                      setViewingDate(nextDate);
                      setBookingError("");
                      if (
                        nextDate === todayStr &&
                        viewingTime &&
                        isViewingDateTimeInPastOrNow(nextDate, viewingTime)
                      ) {
                        setViewingTime(getNextMinuteTimeStr());
                      }
                    }}
                  />
                </label>

                <label>
                  Preferred Time
                  <input
                    type="time"
                    min={minTimeForSelectedDate}
                    required
                    value={viewingTime}
                    onChange={(e) => {
                      setViewingTime(e.target.value);
                      setBookingError("");
                    }}
                  />
                  {viewingDate === todayStr && (
                    <span className="field-hint">
                      For today, select a time after {getNextMinuteTimeStr()}.
                    </span>
                  )}
                </label>

                <label>
                  Notes (Optional)
                  <textarea
                    rows={3}
                    maxLength={500}
                    placeholder="Any questions or timing preferences..."
                    value={feedbackNotes}
                    onChange={(e) => setFeedbackNotes(e.target.value)}
                  />
                </label>

                <button type="submit" className="btn btn-outline full-width" disabled={booking}>
                  {booking ? "Scheduling..." : "Confirm Viewing Appointment"}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
