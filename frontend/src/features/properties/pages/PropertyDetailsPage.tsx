import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { extractErrorMessage } from "../../../api/axiosClient";
import { useAuth } from "../../../auth/AuthContext";
import { applicationsApi } from "../../applications/api";
import { viewingsApi } from "../../viewings/api";
import { propertiesApi } from "../api";
import type { PropertyItem } from "../types";

const MAX_MONEY = 100000000;

function getLocalTodayStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getStatusClass(status: string) {
  return `status-badge status-${status.toLowerCase().replace(/\s+/g, "-")}`;
}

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

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    setError("");
    propertiesApi
      .getById(Number(id))
      .then((data) => {
        setProperty(data);
        setMonthlyRent(String(data.price));
      })
      .catch((err) => setError(extractErrorMessage(err, "Failed to load property details.")))
      .finally(() => setLoading(false));
  }, [id]);

  const handleBookViewing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!property) return;

    setBookingError("");
    setBookingSuccess("");

    if (viewingDate && viewingDate < todayStr) {
      setBookingError("Viewing date cannot be in the past.");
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

    const numericRent = monthlyRent ? Number(monthlyRent) : property.price;
    if (Number.isNaN(numericRent) || numericRent < 1 || numericRent > MAX_MONEY) {
      setApplyError(`Monthly rent must be between 1 and ${MAX_MONEY.toLocaleString()} EGP.`);
      return;
    }

    if (moveInDate && moveInDate < todayStr) {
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
            <span className={getStatusClass(property.status)}>{property.status}</span>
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
              <form onSubmit={handleApplyToRent} className="form">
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
                    max={MAX_MONEY}
                    step="0.01"
                    required
                    value={monthlyRent}
                    onChange={(e) => setMonthlyRent(e.target.value)}
                  />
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
              <form onSubmit={handleBookViewing} className="form">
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
                    onChange={(e) => setViewingDate(e.target.value)}
                  />
                </label>

                <label>
                  Preferred Time
                  <input
                    type="time"
                    required
                    value={viewingTime}
                    onChange={(e) => setViewingTime(e.target.value)}
                  />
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
