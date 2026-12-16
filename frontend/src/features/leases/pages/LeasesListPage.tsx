import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { extractErrorMessage } from "../../../api/axiosClient";
import { useAuth } from "../../../auth/AuthContext";
import { leasesApi } from "../api";
import type { LeaseSummary } from "../types";

function getStatusClass(status: string) {
  return `status-badge status-${status.toLowerCase().replace(/\s+/g, "-")}`;
}

export const LeasesListPage: React.FC = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === "Admin";
  const detailBasePath =
    user?.role === "Admin"
      ? "/admin/leases"
      : user?.role === "Landlord"
      ? "/landlord/leases"
      : "/leases";

  const [leases, setLeases] = useState<LeaseSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchLeases = async () => {
    setLoading(true);
    setError("");
    try {
      const data = isAdmin
        ? await leasesApi.getAllAdminLeases()
        : await leasesApi.getMyLeases();
      setLeases(data);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load lease contracts."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLeases();
  }, [isAdmin]);

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h2>{isAdmin ? "All Lease Contracts" : "My Lease Contracts"}</h2>
          <p className="subtitle">
            {isAdmin
              ? "Review, edit, or terminate residential lease contracts across the platform"
              : "View your active and past lease contracts and manage registered occupants"}
          </p>
        </div>
        <button className="btn btn-outline" onClick={fetchLeases}>
          Refresh
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="card">
        {loading ? (
          <p>Loading lease contracts...</p>
        ) : leases.length === 0 ? (
          <p className="subtitle" style={{ margin: 0 }}>
            No lease contracts found.
          </p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Property</th>
                  <th>Tenant</th>
                  <th>Landlord</th>
                  <th>Period</th>
                  <th>Rent / Deposit</th>
                  <th>Occupants</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {leases.map((l) => (
                  <tr key={l.leaseId}>
                    <td>
                      <strong>{l.propertyAddress}</strong>
                      <div className="field-hint">{l.propertyDistrict}</div>
                    </td>
                    <td>{l.tenantName}</td>
                    <td>{l.landlordName}</td>
                    <td>
                      {l.startDate} → {l.endDate}
                    </td>
                    <td>
                      {l.monthlyRent != null ? `${l.monthlyRent.toLocaleString()} EGP/mo` : "—"}
                      <div className="field-hint">
                        Deposit:{" "}
                        {l.securityDeposit != null
                          ? `${l.securityDeposit.toLocaleString()} EGP`
                          : "0 EGP"}
                      </div>
                    </td>
                    <td>{l.occupantsCount}</td>
                    <td>
                      <span className={getStatusClass(l.status)}>{l.status}</span>
                    </td>
                    <td>
                      <Link
                        to={`${detailBasePath}/${l.leaseId}`}
                        className="btn btn-primary btn-sm"
                      >
                        Manage
                      </Link>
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
