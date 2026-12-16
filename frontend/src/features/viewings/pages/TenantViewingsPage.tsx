import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { extractErrorMessage } from "../../../api/axiosClient";
import { viewingsApi } from "../api";
import type { PropertyViewing } from "../types";

function getStatusClass(status: string) {
  return `status-badge status-${status.toLowerCase().replace(/\s+/g, "-")}`;
}

export const TenantViewingsPage: React.FC = () => {
  const [viewings, setViewings] = useState<PropertyViewing[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const fetchViewings = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await viewingsApi.getMyViewings(statusFilter || undefined);
      setViewings(data);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load your viewing appointments."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchViewings();
  }, [statusFilter]);

  const handleCancel = async (v: PropertyViewing) => {
    if (!window.confirm("Cancel this scheduled viewing appointment?")) return;
    setError("");
    setSuccess("");
    try {
      await viewingsApi.updateMyViewing(v.propertyId, v.tenantId, v.viewingDate, {
        status: "Cancelled",
        feedbackNotes: v.feedbackNotes || undefined,
      });
      setSuccess("Viewing appointment cancelled.");
      await fetchViewings();
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to cancel viewing."));
    }
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h2>My Viewing Appointments</h2>
          <p className="subtitle">Track and manage your scheduled property inspections</p>
        </div>
        <Link to="/properties" className="btn btn-primary">
          Explore Properties
        </Link>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <div className="card">
        <div className="toolbar">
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
          <p>Loading appointments...</p>
        ) : viewings.length === 0 ? (
          <p className="subtitle" style={{ margin: 0 }}>
            You have no viewing appointments matching this filter.
          </p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Property</th>
                  <th>Landlord</th>
                  <th>Date & Time</th>
                  <th>Status</th>
                  <th>Notes</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {viewings.map((v) => (
                  <tr key={`${v.propertyId}-${v.tenantId}-${v.viewingDate}`}>
                    <td>
                      <Link to={`/properties/${v.propertyId}`}>{v.propertyAddress}</Link>
                      <div className="field-hint">
                        {v.propertyDistrict} · {v.propertyPrice.toLocaleString()} EGP/mo
                      </div>
                    </td>
                    <td>
                      <Link to={`/users/${v.landlordId}`}>{v.landlordName}</Link>
                      {v.landlordPhone && <div className="field-hint">{v.landlordPhone}</div>}
                    </td>
                    <td>
                      {v.viewingDate}
                      <div className="field-hint">{v.viewingTime}</div>
                    </td>
                    <td>
                      <span className={getStatusClass(v.status)}>{v.status}</span>
                    </td>
                    <td>{v.feedbackNotes || "—"}</td>
                    <td>
                      {v.status === "Scheduled" ? (
                        <button
                          className="btn btn-danger btn-sm"
                          onClick={() => handleCancel(v)}
                        >
                          Cancel
                        </button>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
