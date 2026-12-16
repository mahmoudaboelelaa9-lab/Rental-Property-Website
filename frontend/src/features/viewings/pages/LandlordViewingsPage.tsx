import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { extractErrorMessage } from "../../../api/axiosClient";
import { viewingsApi } from "../api";
import type { PropertyViewing, ViewingStatus } from "../types";

function getStatusClass(status: string) {
  return `status-badge status-${status.toLowerCase().replace(/\s+/g, "-")}`;
}

export const LandlordViewingsPage: React.FC = () => {
  const [viewings, setViewings] = useState<PropertyViewing[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editStatus, setEditStatus] = useState<ViewingStatus>("Completed");
  const [editNotes, setEditNotes] = useState("");

  const fetchViewings = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await viewingsApi.getLandlordViewings(statusFilter || undefined);
      setViewings(data);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load viewing requests."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchViewings();
  }, [statusFilter]);

  const startEdit = (v: PropertyViewing) => {
    setEditingKey(`${v.propertyId}-${v.tenantId}-${v.viewingDate}`);
    setEditStatus(v.status);
    setEditNotes(v.feedbackNotes || "");
  };

  const handleSave = async (v: PropertyViewing) => {
    setError("");
    setSuccess("");
    try {
      await viewingsApi.updateLandlordViewing(v.propertyId, v.tenantId, v.viewingDate, {
        status: editStatus,
        feedbackNotes: editNotes,
      });
      setEditingKey(null);
      setSuccess("Viewing appointment updated.");
      await fetchViewings();
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to update viewing."));
    }
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h2>Viewing Requests</h2>
          <p className="subtitle">Review and update inspection appointments on your properties</p>
        </div>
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
                  const isEditing = editingKey === key;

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
                        {isEditing ? (
                          <select
                            value={editStatus}
                            onChange={(e) => setEditStatus(e.target.value as ViewingStatus)}
                          >
                            <option value="Scheduled">Scheduled</option>
                            <option value="Completed">Completed</option>
                            <option value="Cancelled">Cancelled</option>
                            <option value="No-Show">No-Show</option>
                          </select>
                        ) : (
                          <span className={getStatusClass(v.status)}>{v.status}</span>
                        )}
                      </td>
                      <td>
                        {isEditing ? (
                          <input
                            value={editNotes}
                            onChange={(e) => setEditNotes(e.target.value)}
                            placeholder="Feedback notes..."
                          />
                        ) : (
                          v.feedbackNotes || "—"
                        )}
                      </td>
                      <td>
                        {isEditing ? (
                          <div className="action-row">
                            <button
                              className="btn btn-primary btn-sm"
                              onClick={() => handleSave(v)}
                            >
                              Save
                            </button>
                            <button
                              className="btn btn-outline btn-sm"
                              onClick={() => setEditingKey(null)}
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            className="btn btn-outline btn-sm"
                            onClick={() => startEdit(v)}
                          >
                            Update
                          </button>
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
    </div>
  );
};
