import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { extractErrorMessage } from "../../../api/axiosClient";
import { propertiesApi } from "../api";
import type { PropertyItem } from "../types";

function getStatusClass(status: string) {
  return `status-badge status-${status.toLowerCase().replace(/\s+/g, "-")}`;
}

export const LandlordPropertiesPage: React.FC = () => {
  const [properties, setProperties] = useState<PropertyItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const fetchProperties = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await propertiesApi.getLandlordProperties();
      setProperties(data);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load your properties."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProperties();
  }, []);

  const handleDelete = async (id: number) => {
    if (!window.confirm("Are you sure you want to delete this property?")) return;
    setError("");
    setSuccess("");
    try {
      await propertiesApi.removeLandlordProperty(id);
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
          <h2>My Properties</h2>
          <p className="subtitle">Manage your rental listings and track approval status</p>
        </div>
        <Link to="/landlord/properties/new" className="btn btn-primary">
          + Add Property
        </Link>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <div className="card">
        {loading ? (
          <p>Loading your properties...</p>
        ) : properties.length === 0 ? (
          <p className="subtitle" style={{ margin: 0 }}>
            You have not listed any properties yet. Click "+ Add Property" to get started.
          </p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Address</th>
                  <th>District</th>
                  <th>Price</th>
                  <th>Specs</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {properties.map((p) => (
                  <tr key={p.propertyId}>
                    <td>
                      <Link to={`/properties/${p.propertyId}`}>{p.address}</Link>
                    </td>
                    <td>{p.district}</td>
                    <td>{p.price.toLocaleString()} EGP</td>
                    <td>
                      {p.roomsCount}R / {p.bathroomsCount}B / {p.size}m²
                    </td>
                    <td>
                      <span className={getStatusClass(p.status)}>{p.status}</span>
                    </td>
                    <td>
                      <div className="action-row">
                        <Link
                          to={`/landlord/properties/${p.propertyId}/edit`}
                          className="btn btn-outline btn-sm"
                        >
                          Edit
                        </Link>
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
