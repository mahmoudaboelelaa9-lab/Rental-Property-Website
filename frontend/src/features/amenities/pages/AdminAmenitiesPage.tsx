import React, { useEffect, useState } from "react";
import { extractErrorMessage } from "../../../api/axiosClient";
import { amenitiesApi } from "../api";
import type { Amenity } from "../types";

export const AdminAmenitiesPage: React.FC = () => {
  const [amenities, setAmenities] = useState<Amenity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [editingId, setEditingId] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);

  const fetchAmenities = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await amenitiesApi.getAll();
      setAmenities(data);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load amenities."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAmenities();
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setName("");
    setDescription("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setSaving(true);
    try {
      const payload = { name: name.trim(), description: description.trim() || null };
      if (editingId != null) {
        await amenitiesApi.update(editingId, payload);
        setSuccess("Amenity updated successfully.");
      } else {
        await amenitiesApi.create(payload);
        setSuccess("Amenity created successfully.");
      }
      resetForm();
      await fetchAmenities();
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to save amenity."));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm("Delete this amenity? It will also be unlinked from properties.")) return;
    setError("");
    setSuccess("");
    try {
      await amenitiesApi.remove(id);
      setSuccess("Amenity deleted successfully.");
      await fetchAmenities();
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to delete amenity."));
    }
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h2>Amenities Catalog</h2>
          <p className="subtitle">Manage property features available for landlord listings</p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <div className="grid-two">
        <div className="card" style={{ alignSelf: "start" }}>
          <h3>{editingId != null ? "Edit Amenity" : "Add New Amenity"}</h3>
          <form onSubmit={handleSubmit} className="form" style={{ marginTop: "0.75rem" }}>
            <label>
              Name *
              <input
                required
                maxLength={100}
                placeholder="e.g., Central AC, Balcony, Elevator"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <label>
              Description (Optional)
              <textarea
                rows={3}
                maxLength={300}
                placeholder="Brief details about this amenity..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </label>
            <div className="action-row">
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? "Saving..." : editingId != null ? "Update Amenity" : "Create Amenity"}
              </button>
              {editingId != null && (
                <button type="button" className="btn btn-outline" onClick={resetForm}>
                  Cancel
                </button>
              )}
            </div>
          </form>
        </div>

        <div className="card">
          <h3>Existing Amenities ({amenities.length})</h3>
          {loading ? (
            <p>Loading amenities...</p>
          ) : amenities.length === 0 ? (
            <p className="subtitle" style={{ margin: "0.5rem 0 0" }}>
              No amenities configured yet.
            </p>
          ) : (
            <div className="table-wrap" style={{ marginTop: "0.75rem" }}>
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Description</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {amenities.map((a) => (
                    <tr key={a.amenityId}>
                      <td>
                        <strong>{a.name}</strong>
                      </td>
                      <td>{a.description || "—"}</td>
                      <td>
                        <div className="action-row">
                          <button
                            className="btn btn-outline btn-sm"
                            onClick={() => {
                              setEditingId(a.amenityId);
                              setName(a.name);
                              setDescription(a.description || "");
                              setError("");
                              setSuccess("");
                            }}
                          >
                            Edit
                          </button>
                          <button
                            className="btn btn-danger btn-sm"
                            onClick={() => handleDelete(a.amenityId)}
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
    </div>
  );
};
