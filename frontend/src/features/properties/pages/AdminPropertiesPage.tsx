import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { extractErrorMessage } from "../../../api/axiosClient";
import { propertiesApi } from "../api";
import type { PropertyItem, PropertyStatus } from "../types";

function getStatusClass(status: string) {
  return `status-badge status-${status.toLowerCase().replace(/\s+/g, "-")}`;
}

export const AdminPropertiesPage: React.FC = () => {
  const [properties, setProperties] = useState<PropertyItem[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const fetchProperties = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await propertiesApi.getAdminProperties(
        statusFilter || undefined,
        search.trim() || undefined
      );
      setProperties(data);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load properties."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProperties();
  }, [statusFilter]);

  const handleStatusChange = async (id: number, status: PropertyStatus) => {
    setError("");
    setSuccess("");
    try {
      await propertiesApi.updateAdminStatus(id, status);
      setSuccess(
        status === "Inactive"
          ? 'Property status updated to "Inactive" and any scheduled viewings were automatically cancelled.'
          : `Property status updated to "${status}".`
      );
      await fetchProperties();
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to update property status."));
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm("Are you sure you want to delete this property?")) return;
    setError("");
    setSuccess("");
    try {
      await propertiesApi.removeAdminProperty(id);
      setSuccess("Property deleted successfully.");
      await fetchProperties();
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to delete property."));
    }
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h2>Property Approvals & Moderation</h2>
          <p className="subtitle">Review pending listings and moderate all platform properties</p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <div className="card">
        <form
          className="toolbar"
          onSubmit={(e) => {
            e.preventDefault();
            fetchProperties();
          }}
        >
          <input
            placeholder="Search address, district, landlord name, or username..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All Statuses</option>
            <option value="Pending Approval">Pending Approval</option>
            <option value="Available">Available</option>
            <option value="Rented">Rented</option>
            <option value="Under Maintenance">Under Maintenance</option>
            <option value="Inactive">Inactive</option>
          </select>
          <button type="submit" className="btn btn-primary">
            Search
          </button>
          <button type="button" className="btn btn-outline" onClick={fetchProperties}>
            Refresh
          </button>
        </form>

        {loading ? (
          <p>Loading properties...</p>
        ) : properties.length === 0 ? (
          <p className="subtitle" style={{ margin: 0 }}>
            No properties match your filter.
          </p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Property</th>
                  <th>Landlord</th>
                  <th>Price</th>
                  <th>Status</th>
                  <th>Moderation Actions</th>
                </tr>
              </thead>
              <tbody>
                {properties.map((p) => (
                  <tr key={p.propertyId}>
                    <td>
                      <Link to={`/properties/${p.propertyId}`}>{p.address}</Link>
                      <div className="field-hint">
                        {p.district} · {p.roomsCount}R / {p.bathroomsCount}B / {p.size}m²
                      </div>
                    </td>
                    <td>
                      <Link to={`/users/${p.landlordId}`}>{p.landlordName}</Link>
                      <div className="field-hint">@{p.landlordUserName}</div>
                    </td>
                    <td>{p.price.toLocaleString()} EGP</td>
                    <td>
                      <span className={getStatusClass(p.status)}>{p.status}</span>
                    </td>
                    <td>
                      <div className="action-row">
                        {p.status === "Pending Approval" && (
                          <button
                            className="btn btn-success btn-sm"
                            onClick={() => handleStatusChange(p.propertyId, "Available")}
                          >
                            Approve
                          </button>
                        )}
                        {p.status !== "Inactive" && p.status !== "Rented" && (
                          <button
                            className="btn btn-outline btn-sm"
                            onClick={() => handleStatusChange(p.propertyId, "Inactive")}
                          >
                            Deactivate
                          </button>
                        )}
                        {p.status === "Inactive" && (
                          <button
                            className="btn btn-outline btn-sm"
                            onClick={() => handleStatusChange(p.propertyId, "Available")}
                          >
                            Restore
                          </button>
                        )}
                        <button
                          className="btn btn-danger btn-sm"
                          onClick={() => handleDelete(p.propertyId)}
                        >
                          Delete
                        </button>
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
