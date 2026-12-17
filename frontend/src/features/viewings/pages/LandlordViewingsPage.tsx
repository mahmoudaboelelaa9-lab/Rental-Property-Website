import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { extractErrorMessage } from "../../../api/axiosClient";
import { StatusBadge } from "../../../components/StatusBadge";
import { isViewingDateTimeInPastOrNow } from "../../../utils/validation";
import { propertiesApi } from "../../properties/api";
import type { PropertyItem } from "../../properties/types";
import { viewingsApi } from "../api";
import type { PropertyViewing } from "../types";

function getStatusNote(status: string): string {
  switch (status) {
    case "Completed":
      return "Automatically completed after viewing time";
    case "No-Show":
      return "Automatically marked No-Show after viewing time";
    case "Cancelled":
      return "Cancelled (becomes No-Show after viewing time)";
    default:
      return "";
  }
}

export const LandlordViewingsPage: React.FC = () => {
  const [viewings, setViewings] = useState<PropertyViewing[]>([]);
  const [properties, setProperties] = useState<PropertyItem[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [propertyIdFilter, setPropertyIdFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [cancellingViewing, setCancellingViewing] = useState<PropertyViewing | null>(null);
  const [cancelNotes, setCancelNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const fetchViewings = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await viewingsApi.getLandlordViewings(
        statusFilter || undefined,
        propertyIdFilter ? Number(propertyIdFilter) : undefined
      );
      setViewings(data);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load viewing requests."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    propertiesApi.getLandlordProperties().then(setProperties).catch(() => {});
  }, []);

  useEffect(() => {
    fetchViewings();
  }, [statusFilter, propertyIdFilter]);

  const openCancelModal = (v: PropertyViewing) => {
    setCancellingViewing(v);
    setCancelNotes(v.feedbackNotes || "");
    setError("");
    setSuccess("");
  };

  const handleConfirmCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancellingViewing) return;

    setError("");
    setSuccess("");
    setSubmitting(true);
    try {
      await viewingsApi.updateLandlordViewing(
        cancellingViewing.propertyId,
        cancellingViewing.tenantId,
        cancellingViewing.viewingDate,
        {
          status: "Cancelled",
          feedbackNotes: cancelNotes.trim() || undefined,
        }
      );
      setCancellingViewing(null);
      setCancelNotes("");
      setSuccess("Viewing appointment cancelled.");
      await fetchViewings();
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to cancel viewing."));
      setCancellingViewing(null);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h2>Viewing Requests</h2>
          <p className="subtitle">
            Review upcoming property viewings. Past viewings automatically transition to Completed or
            No-Show after their scheduled time.
          </p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <div className="card">
        <div className="toolbar">
          <select
            aria-label="Filter viewings by property"
            value={propertyIdFilter}
            onChange={(e) => setPropertyIdFilter(e.target.value)}
          >
            <option value="">All Properties ({properties.length})</option>
            {properties.map((p) => (
              <option key={p.propertyId} value={p.propertyId}>
                {p.address} ({p.district})
              </option>
            ))}
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All Statuses</option>
            <option value="Scheduled">Scheduled</option>
            <option value="Completed">Completed</option>
            <option value="Cancelled">Cancelled</option>
            <option value="No-Show">No-Show</option>
          </select>
          <button className="btn btn-outline" onClick={fetchViewings}>
            Refresh
          </button>
        </div>

        {loading ? (
          <p>Loading viewing requests...</p>
        ) : viewings.length === 0 ? (
          <p className="subtitle" style={{ margin: 0 }}>
            No viewing requests found.
          </p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Property</th>
                  <th>Tenant</th>
                  <th>Date & Time</th>
                  <th>Status</th>
                  <th>Feedback Notes</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {viewings.map((v) => {
                  const key = `${v.propertyId}-${v.tenantId}-${v.viewingDate}`;
                  const canCancel =
                    v.status === "Scheduled" &&
                    !isViewingDateTimeInPastOrNow(v.viewingDate, v.viewingTime);
                  const statusNote = getStatusNote(v.status);

                  return (
                    <tr key={key}>
                      <td>
                        <Link to={`/properties/${v.propertyId}`}>{v.propertyAddress}</Link>
                        <div className="field-hint">{v.propertyDistrict}</div>
                      </td>
                      <td>
                        <Link to={`/users/${v.tenantId}`}>{v.tenantName}</Link>
                        {v.tenantPhone && <div className="field-hint">{v.tenantPhone}</div>}
                      </td>
                      <td>
                        {v.viewingDate}
                        <div className="field-hint">{v.viewingTime}</div>
                      </td>
                      <td>
                        <StatusBadge status={v.status} />
                        {statusNote && <div className="field-hint">{statusNote}</div>}
                      </td>
                      <td>{v.feedbackNotes || "—"}</td>
                      <td>
                        {canCancel ? (
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => openCancelModal(v)}
                          >
                            Cancel Viewing
                          </button>
                        ) : (
                          <span className="field-hint">Read-only</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {cancellingViewing && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cancel-viewing-title"
          onClick={() => !submitting && setCancellingViewing(null)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h3 id="cancel-viewing-title">Cancel Viewing Appointment</h3>
            <p>
              Cancel the scheduled viewing with <strong>{cancellingViewing.tenantName}</strong> at{" "}
              <strong>{cancellingViewing.propertyAddress}</strong> on{" "}
              <strong>
                {cancellingViewing.viewingDate} at {cancellingViewing.viewingTime}
              </strong>
              ? Cancelled viewings automatically become No-Show once the scheduled time passes.
            </p>
            <form onSubmit={handleConfirmCancel} className="form">
              <label>
                Feedback Note (Optional)
                <textarea
                  rows={3}
                  maxLength={500}
                  placeholder="Share a reason or rescheduling note for the tenant..."
                  value={cancelNotes}
                  onChange={(e) => setCancelNotes(e.target.value)}
                />
              </label>
              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-outline"
                  disabled={submitting}
                  onClick={() => setCancellingViewing(null)}
                >
                  Keep Scheduled
                </button>
                <button type="submit" className="btn btn-danger" disabled={submitting}>
                  {submitting ? "Cancelling..." : "Confirm Cancel Viewing"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
