import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { extractErrorMessage } from "../../../api/axiosClient";
import { applicationsApi } from "../api";
import type { RentalApplicationItem } from "../types";

function getStatusClass(status: string) {
  return `status-badge status-${status.toLowerCase().replace(/\s+/g, "-")}`;
}

export const TenantApplicationsPage: React.FC = () => {
  const [applications, setApplications] = useState<RentalApplicationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [cancellingId, setCancellingId] = useState<number | null>(null);

  const fetchApplications = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await applicationsApi.getMine();
      setApplications(data);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load your rental applications."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchApplications();
  }, []);

  const handleCancel = async (applicationId: number) => {
    if (!window.confirm("Withdraw this rental application?")) return;
    setError("");
    setSuccess("");
    setCancellingId(applicationId);
    try {
      const res = await applicationsApi.cancel(applicationId);
      setSuccess(res.message || "Application withdrawn.");
      await fetchApplications();
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to cancel application."));
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h2>My Rental Applications</h2>
          <p className="subtitle">Track status of properties you have applied to rent</p>
        </div>
        <Link to="/properties" className="btn btn-primary">
          Browse Available Properties
        </Link>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <div className="card">
        <div className="toolbar">
          <button className="btn btn-outline" onClick={fetchApplications}>
            Refresh
          </button>
        </div>

        {loading ? (
          <p>Loading applications...</p>
        ) : applications.length === 0 ? (
          <p className="subtitle" style={{ margin: 0 }}>
            You have not submitted any rental applications yet.
          </p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Property</th>
                  <th>Applied On</th>
                  <th>Move-In Date</th>
                  <th>Proposed Rent</th>
                  <th>Status</th>
                  <th>Notes</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {applications.map((app) => (
                  <tr key={app.applicationId}>
                    <td>
                      <Link to={`/properties/${app.propertyId}`}>{app.propertyAddress}</Link>
                      <div className="field-hint">{app.propertyDistrict}</div>
                    </td>
                    <td>{app.applicationDate}</td>
                    <td>{app.moveInDate || "—"}</td>
                    <td>
                      {app.monthlyRent != null
                        ? `${app.monthlyRent.toLocaleString()} EGP`
                        : "—"}
                    </td>
                    <td>
                      <span className={getStatusClass(app.status)}>{app.status}</span>
                    </td>
                    <td>{app.notes || "—"}</td>
                    <td>
                      <div className="action-row">
                        {app.status === "Pending" && (
                          <button
                            className="btn btn-danger btn-sm"
                            disabled={cancellingId === app.applicationId}
                            onClick={() => handleCancel(app.applicationId)}
                          >
                            {cancellingId === app.applicationId ? "Cancelling..." : "Withdraw"}
                          </button>
                        )}
                        {app.leaseId != null && (
                          <Link to={`/leases/${app.leaseId}`} className="btn btn-primary btn-sm">
                            View Lease
                          </Link>
                        )}
                        {app.status !== "Pending" && app.leaseId == null && "—"}
                      </div>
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
