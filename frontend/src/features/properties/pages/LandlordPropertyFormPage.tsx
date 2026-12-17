import React, { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { extractErrorMessage } from "../../../api/axiosClient";
import {
  blockInvalidNumericKeys,
  MAX_BATHROOMS,
  MAX_NUMERIC_VALUE,
  MAX_OCCUPANTS,
  MAX_ROOMS,
  validateNumberRange,
} from "../../../utils/validation";
import { amenitiesApi } from "../../amenities/api";
import type { Amenity } from "../../amenities/types";
import { propertiesApi } from "../api";
import type { PropertyItem, PropertyStatus } from "../types";

const emptyForm = {
  address: "",
  district: "",
  roomsCount: "3",
  bathroomsCount: "2",
  size: "120",
  price: "15000",
  maxOccupants: "4",
  status: "Available" as PropertyStatus,
  description: "",
  amenityIds: [] as number[],
};

export const LandlordPropertyFormPage: React.FC = () => {
  const { id } = useParams<{ id?: string }>();
  const isEditMode = Boolean(id);
  const navigate = useNavigate();

  const [amenities, setAmenities] = useState<Amenity[]>([]);
  const [editingProperty, setEditingProperty] = useState<PropertyItem | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(isEditMode);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    amenitiesApi.getAll().then(setAmenities).catch(() => {});
  }, []);

  useEffect(() => {
    if (!id) {
      setEditingProperty(null);
      setForm(emptyForm);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");
    propertiesApi
      .getById(Number(id))
      .then((p) => {
        setEditingProperty(p);
        setForm({
          address: p.address,
          district: p.district,
          roomsCount: String(p.roomsCount),
          bathroomsCount: String(p.bathroomsCount),
          size: String(p.size),
          price: String(p.price),
          maxOccupants: p.maxOccupants != null ? String(p.maxOccupants) : "",
          status: p.status,
          description: p.description || "",
          amenityIds: p.amenities.map((a) => a.amenityId),
        });
      })
      .catch((err) => setError(extractErrorMessage(err, "Failed to load property details.")))
      .finally(() => setLoading(false));
  }, [id]);

  const toggleAmenity = (amenityId: number) => {
    setForm((prev) => ({
      ...prev,
      amenityIds: prev.amenityIds.includes(amenityId)
        ? prev.amenityIds.filter((a) => a !== amenityId)
        : [...prev.amenityIds, amenityId],
    }));
  };

  const isEditingRented = editingProperty?.status === "Rented";
  const isEditingInactive = editingProperty?.status === "Inactive";
  const isMaxOccupantsLockedUnlimited = isEditingRented && editingProperty?.maxOccupants == null;
  const minAllowedMaxOccupants =
    isEditingRented && editingProperty?.maxOccupants != null
      ? editingProperty.maxOccupants
      : 1;
  const canChangeStatus =
    editingProperty != null &&
    editingProperty.status !== "Pending Approval" &&
    editingProperty.status !== "Rented";

  const lockedFieldStyle: React.CSSProperties | undefined = isEditingRented
    ? { opacity: 0.65, cursor: "not-allowed" }
    : undefined;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!isEditingRented) {
      if (!form.address.trim() || !form.district.trim()) {
        setError("Address and District are required.");
        return;
      }

      const priceErr = validateNumberRange(form.price, "Monthly price", 1, MAX_NUMERIC_VALUE, {
        required: true,
      });
      if (priceErr) {
        setError(priceErr);
        return;
      }

      const sizeErr = validateNumberRange(form.size, "Size", 1, MAX_NUMERIC_VALUE, {
        required: true,
      });
      if (sizeErr) {
        setError(sizeErr);
        return;
      }

      const roomsErr = validateNumberRange(form.roomsCount, "Rooms count", 1, MAX_ROOMS, {
        required: true,
        integer: true,
      });
      if (roomsErr) {
        setError(roomsErr);
        return;
      }

      const bathsErr = validateNumberRange(
        form.bathroomsCount,
        "Bathrooms count",
        1,
        MAX_BATHROOMS,
        { required: true, integer: true }
      );
      if (bathsErr) {
        setError(bathsErr);
        return;
      }
    }

    if (!isMaxOccupantsLockedUnlimited && form.maxOccupants.trim() !== "") {
      const occErr = validateNumberRange(
        form.maxOccupants,
        "Max occupants",
        minAllowedMaxOccupants,
        MAX_OCCUPANTS,
        { integer: true }
      );
      if (occErr) {
        setError(occErr);
        return;
      }
    }

    const parsedMaxOccupants = form.maxOccupants.trim() !== "" ? Number(form.maxOccupants) : null;

    if (isEditingRented && editingProperty) {
      if (editingProperty.maxOccupants == null && parsedMaxOccupants != null) {
        setError("Cannot add a Max Occupants limit while this property is rented.");
        return;
      }
      if (
        editingProperty.maxOccupants != null &&
        parsedMaxOccupants != null &&
        parsedMaxOccupants < editingProperty.maxOccupants
      ) {
        setError(
          `Cannot lower Max Occupants below ${editingProperty.maxOccupants} while this property is rented.`
        );
        return;
      }
    }

    setSaving(true);
    try {
      const basePayload =
        isEditingRented && editingProperty
          ? {
              address: editingProperty.address,
              district: editingProperty.district,
              roomsCount: editingProperty.roomsCount,
              bathroomsCount: editingProperty.bathroomsCount,
              size: editingProperty.size,
              price: editingProperty.price,
              maxOccupants: isMaxOccupantsLockedUnlimited ? null : parsedMaxOccupants,
              description: form.description.trim() || null,
              amenityIds: form.amenityIds,
            }
          : {
              address: form.address.trim(),
              district: form.district.trim(),
              roomsCount: Number(form.roomsCount),
              bathroomsCount: Number(form.bathroomsCount),
              size: Number(form.size),
              price: Number(form.price),
              maxOccupants: parsedMaxOccupants,
              description: form.description.trim() || null,
              amenityIds: form.amenityIds,
            };

      if (isEditMode && editingProperty) {
        await propertiesApi.updateLandlordProperty(editingProperty.propertyId, {
          ...basePayload,
          status: canChangeStatus ? form.status : undefined,
        });
      } else {
        await propertiesApi.createLandlordProperty(basePayload);
      }

      navigate("/landlord/properties");
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to save property."));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="page-container">
        <p>Loading property...</p>
      </div>
    );
  }

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h2>{isEditMode ? "Edit Property" : "Add New Property"}</h2>
          <p className="subtitle">
            {isEditMode
              ? "Update listing details, amenities, and availability"
              : "New properties are submitted for Admin approval before becoming visible"}
          </p>
        </div>
        <Link to="/landlord/properties" className="btn btn-outline">
          ← Back to My Properties
        </Link>
      </div>

      <div className="card">
        {error && <div className="alert alert-error">{error}</div>}

        {isEditingRented && (
          <div
            className="alert"
            style={{
              background: "var(--accent-soft-bg)",
              color: "var(--accent-soft-text)",
              border: "1px solid var(--accent-soft-border)",
            }}
          >
            This property is currently <strong>Rented</strong>. Core specs (address, district,
            price, size, rooms, and bathrooms) are locked until the lease ends. You can still
            update the description, amenities, or increase Max Occupants.
          </div>
        )}

        <form onSubmit={handleSubmit} className="form" noValidate>
          <div className="form-row">
            <label>
              Address *
              <input
                required
                maxLength={255}
                disabled={isEditingRented}
                style={lockedFieldStyle}
                placeholder="15 Nile St, Unit 501, Maadi"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />
            </label>
            <label>
              District *
              <input
                required
                maxLength={100}
                disabled={isEditingRented}
                style={lockedFieldStyle}
                placeholder="Maadi"
                value={form.district}
                onChange={(e) => setForm({ ...form, district: e.target.value })}
              />
            </label>
          </div>

          <div className="form-row">
            <label>
              Monthly Price (EGP) *
              <input
                type="number"
                min={1}
                max={MAX_NUMERIC_VALUE}
                step="0.01"
                required
                disabled={isEditingRented}
                style={lockedFieldStyle}
                value={form.price}
                onKeyDown={(e) => blockInvalidNumericKeys(e, true)}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
              />
            </label>
            <label>
              Size (m²) *
              <input
                type="number"
                min={1}
                max={MAX_NUMERIC_VALUE}
                step="0.5"
                required
                disabled={isEditingRented}
                style={lockedFieldStyle}
                value={form.size}
                onKeyDown={(e) => blockInvalidNumericKeys(e, true)}
                onChange={(e) => setForm({ ...form, size: e.target.value })}
              />
            </label>
          </div>

          <div className="form-row">
            <label>
              Rooms * (1 - {MAX_ROOMS})
              <input
                type="number"
                min={1}
                max={MAX_ROOMS}
                step={1}
                required
                disabled={isEditingRented}
                style={lockedFieldStyle}
                value={form.roomsCount}
                onKeyDown={(e) => blockInvalidNumericKeys(e, false)}
                onChange={(e) => setForm({ ...form, roomsCount: e.target.value })}
              />
            </label>
            <label>
              Bathrooms * (1 - {MAX_BATHROOMS})
              <input
                type="number"
                min={1}
                max={MAX_BATHROOMS}
                step={1}
                required
                disabled={isEditingRented}
                style={lockedFieldStyle}
                value={form.bathroomsCount}
                onKeyDown={(e) => blockInvalidNumericKeys(e, false)}
                onChange={(e) => setForm({ ...form, bathroomsCount: e.target.value })}
              />
            </label>
          </div>

          <div className="form-row">
            <label>
              Max Occupants (Optional, {minAllowedMaxOccupants} - {MAX_OCCUPANTS})
              <input
                type="number"
                min={minAllowedMaxOccupants}
                max={MAX_OCCUPANTS}
                step={1}
                disabled={isMaxOccupantsLockedUnlimited}
                style={
                  isMaxOccupantsLockedUnlimited
                    ? { opacity: 0.65, cursor: "not-allowed" }
                    : undefined
                }
                placeholder={isMaxOccupantsLockedUnlimited ? "Unlimited (locked while rented)" : ""}
                value={form.maxOccupants}
                onKeyDown={(e) => blockInvalidNumericKeys(e, false)}
                onChange={(e) => setForm({ ...form, maxOccupants: e.target.value })}
              />
              {isEditingRented && editingProperty?.maxOccupants != null && (
                <span className="field-hint">
                  Minimum {editingProperty.maxOccupants} while rented (or clear for unlimited).
                </span>
              )}
            </label>

            {canChangeStatus && (
              <label>
                Status
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value as PropertyStatus })}
                >
                  {isEditingInactive ? (
                    <>
                      <option value="Inactive">Inactive</option>
                      <option value="Pending Approval">Resubmit for Admin Approval</option>
                    </>
                  ) : (
                    <>
                      <option value="Available">Available</option>
                      <option value="Under Maintenance">Under Maintenance</option>
                      <option value="Inactive">Inactive</option>
                    </>
                  )}
                </select>
                {!isEditingInactive && form.status === "Inactive" && (
                  <span className="field-hint">
                    Setting a property to Inactive automatically cancels all scheduled viewings.
                  </span>
                )}
              </label>
            )}
          </div>

          <label>
            Description
            <textarea
              rows={3}
              maxLength={500}
              placeholder="Describe the apartment, floor, view, finishing..."
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </label>

          <div>
            <span style={{ fontSize: "0.88rem", fontWeight: 500, display: "block", marginBottom: "0.5rem" }}>
              Amenities
            </span>
            <div className="amenity-checkbox-grid">
              {amenities.map((a) => (
                <label key={a.amenityId} className="checkbox-item">
                  <input
                    type="checkbox"
                    checked={form.amenityIds.includes(a.amenityId)}
                    onChange={() => toggleAmenity(a.amenityId)}
                  />
                  <span>{a.name}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="action-row">
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "Saving..." : isEditMode ? "Save Changes" : "Create Property"}
            </button>
            <Link to="/landlord/properties" className="btn btn-outline">
              Cancel
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
};
