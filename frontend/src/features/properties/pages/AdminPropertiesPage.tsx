import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { extractErrorMessage } from "../../../api/axiosClient";
import { ConfirmModal } from "../../../components/modal/ConfirmModal";
import { AdminPropertyModerationAPIs } from "../../../services/apis/admin/AdminPropertyModerationAPIs";
import { propertiesApi } from "../api";
import type { PropertyItem, PropertyStatus } from "../types";

function getStatusClass(status: string) {
  return `status-badge status-${status.toLowerCase().replace(/\s+/g, "-")}`;
}

type ModerationAction =
  | { kind: "approve"; property: PropertyItem }
  | { kind: "reject"; property: PropertyItem }
  | { kind: "delist"; property: PropertyItem }
  | { kind: "restore"; property: PropertyItem }
  | { kind: "delete"; property: PropertyItem };

export const AdminPropertiesPage: React.FC = () => {
  const [properties, setProperties] = useState<PropertyItem[]>([]);
  const [activeTab, setActiveTab] = useState<"all" | "pending">("pending");
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [pendingCount, setPendingCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [inspectingProperty, setInspectingProperty] = useState<PropertyItem | null>(null);
  const [pendingAction, setPendingAction] = useState<ModerationAction | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  const fetchProperties = async () => {
    setLoading(true);
    setError("");
    try {
      const effectiveStatus = activeTab === "pending" ? "Pending Approval" : statusFilter || undefined;
      const data = await propertiesApi.getAdminProperties(effectiveStatus, search.trim() || undefined);
      setProperties(data);

      if (activeTab === "pending" && !search.trim()) {
        setPendingCount(data.length);
      } else {
        const pendingList = await propertiesApi.getAdminProperties("Pending Approval");
        setPendingCount(pendingList.length);
      }
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load properties."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchProperties();
  }, [activeTab, statusFilter]);

  const handleConfirmAction = async () => {
    if (!pendingAction) return;
    setError("");
    setSuccess("");
    setActionBusy(true);
    try {
      const { kind, property } = pendingAction;
      if (kind === "approve") {
        await AdminPropertyModerationAPIs.approve(property.propertyId);
        setSuccess(`Listing "${property.address}" approved and set to Available.`);
      } else if (kind === "reject") {
        await AdminPropertyModerationAPIs.reject(property.propertyId);
        setSuccess(`Listing "${property.address}" rejected and set to Inactive.`);
      } else if (kind === "delist") {
        const res = await AdminPropertyModerationAPIs.forceDelist(property.propertyId);
        setSuccess(res.message);
      } else if (kind === "restore") {
        await propertiesApi.updateAdminStatus(property.propertyId, "Available" as PropertyStatus);
        setSuccess(`Listing "${property.address}" restored to Available.`);
      } else if (kind === "delete") {
        await propertiesApi.removeAdminProperty(property.propertyId);
        setSuccess(`Listing "${property.address}" deleted permanently.`);
      }

      setPendingAction(null);
      if (inspectingProperty?.propertyId === property.propertyId) {
        setInspectingProperty(null);
      }
      await fetchProperties();
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to perform property moderation action."));
      setPendingAction(null);
    } finally {
      setActionBusy(false);
    }
  };

  const modalConfig = (() => {
    if (!pendingAction) return null;
    const addr = pendingAction.property.address;
    switch (pendingAction.kind) {
      case "approve":
        return {
          title: "Approve Property Listing",
          message: `Approve "${addr}" so tenants can browse, schedule viewings, and apply to rent?`,
          confirmLabel: "Approve Listing",
          variant: "success" as const,
        };
      case "reject":
        return {
          title: "Reject Pending Listing",
          message: `Reject "${addr}"? Its status will become Inactive and any scheduled viewings will be cancelled.`,
          confirmLabel: "Reject Listing",
          variant: "danger" as const,
        };
      case "delist":
        return {
          title: "Force-Delist Property",
          message: `Force-delist "${addr}" to Inactive? All upcoming scheduled viewings on this listing will be cancelled automatically.`,
          confirmLabel: "Force-Delist",
          variant: "danger" as const,
        };
      case "restore":
        return {
          title: "Restore Property Listing",
          message: `Restore "${addr}" to Available status?`,
          confirmLabel: "Restore Listing",
          variant: "primary" as const,
        };
      case "delete":
        return {
          title: "Delete Property",
          message: `Permanently delete "${addr}"? Properties with existing applications, viewings, or reviews cannot be deleted.`,
          confirmLabel: "Delete Property",
          variant: "danger" as const,
        };
    }
  })();

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h2>Property Approvals & Moderation</h2>
          <p className="subtitle">
            Review pending listings, inspect unit specs & amenities, and moderate platform listings
          </p>
        </div>
        <Link to="/admin/properties/flagged" className="btn btn-outline">
          View Flagged Properties Queue →
        </Link>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <div className="card">
        <div
          className="action-row"
          style={{
            marginBottom: "1rem",
            paddingBottom: "0.75rem",
            borderBottom: "1px solid var(--border-color)",
          }}
        >
          <button
            type="button"
            className={`btn btn-sm ${activeTab === "pending" ? "btn-primary" : "btn-outline"}`}
            onClick={() => setActiveTab("pending")}
          >
            Pending Approval ({pendingCount})
          </button>
          <button
            type="button"
            className={`btn btn-sm ${activeTab === "all" ? "btn-primary" : "btn-outline"}`}
            onClick={() => setActiveTab("all")}
          >
            All Listings
          </button>
        </div>

        <form
          className="toolbar"
          onSubmit={(e) => {
            e.preventDefault();
            void fetchProperties();
          }}
        >
          <input
            placeholder="Search address, district, landlord name, or username..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {activeTab === "all" && (
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">All Statuses</option>
              <option value="Pending Approval">Pending Approval</option>
              <option value="Available">Available</option>
              <option value="Rented">Rented</option>
              <option value="Under Maintenance">Under Maintenance</option>
              <option value="Inactive">Inactive</option>
            </select>
          )}
          <button type="submit" className="btn btn-primary">
            Search
          </button>
          <button type="button" className="btn btn-outline" onClick={() => void fetchProperties()}>
            Refresh
          </button>
        </form>

        {loading ? (
          <p>Loading properties...</p>
        ) : properties.length === 0 ? (
          <p className="subtitle" style={{ margin: 0 }}>
            {activeTab === "pending"
              ? "No properties are awaiting approval right now."
              : "No properties match your filter."}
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
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => setInspectingProperty(p)}
                        >
                          Inspect
                        </button>
                        {p.status === "Pending Approval" && (
                          <>
                            <button
                              type="button"
                              className="btn btn-success btn-sm"
                              onClick={() => setPendingAction({ kind: "approve", property: p })}
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={() => setPendingAction({ kind: "reject", property: p })}
                            >
                              Reject
                            </button>
                          </>
                        )}
                        {p.status !== "Inactive" &&
                          p.status !== "Pending Approval" &&
                          p.status !== "Rented" && (
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => setPendingAction({ kind: "delist", property: p })}
                            >
                              Force-Delist
                            </button>
                          )}
                        {p.status === "Inactive" && (
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => setPendingAction({ kind: "restore", property: p })}
                          >
                            Restore
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => setPendingAction({ kind: "delete", property: p })}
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

      {inspectingProperty && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="inspect-property-title"
          onClick={() => setInspectingProperty(null)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "0.75rem" }}>
              <div>
                <h3 id="inspect-property-title" style={{ margin: 0 }}>
                  {inspectingProperty.address}
                </h3>
                <p className="subtitle" style={{ margin: "0.2rem 0 0" }}>
                  {inspectingProperty.district} · Landlord: {inspectingProperty.landlordName}
                </p>
              </div>
              <StatusBadgeDot status={inspectingProperty.status} />
            </div>

            <div className="spec-boxes" style={{ marginTop: "1rem" }}>
              <div className="spec-box">
                <strong>{inspectingProperty.price.toLocaleString()} EGP</strong>
                <span>Monthly Rent</span>
              </div>
              <div className="spec-box">
                <strong>{inspectingProperty.roomsCount}R / {inspectingProperty.bathroomsCount}B</strong>
                <span>Layout</span>
              </div>
              <div className="spec-box">
                <strong>{inspectingProperty.size} m²</strong>
                <span>Area</span>
              </div>
              <div className="spec-box">
                <strong>{inspectingProperty.maxOccupants ?? "Unlimited"}</strong>
                <span>Max Occupants</span>
              </div>
            </div>

            <p style={{ marginTop: "0.85rem" }}>
              <strong>Description:</strong> {inspectingProperty.description || "No description provided."}
            </p>

            <div style={{ marginTop: "0.75rem" }}>
              <strong>Amenities ({inspectingProperty.amenities.length}):</strong>
              {inspectingProperty.amenities.length === 0 ? (
                <p className="field-hint">None specified</p>
              ) : (
                <div className="amenity-pills" style={{ marginTop: "0.4rem" }}>
                  {inspectingProperty.amenities.map((a) => (
                    <span key={a.amenityId} className="amenity-pill">
                      {a.name}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="modal-actions" style={{ marginTop: "1.25rem" }}>
              {inspectingProperty.status === "Pending Approval" && (
                <>
                  <button
                    type="button"
                    className="btn btn-success"
                    onClick={() => setPendingAction({ kind: "approve", property: inspectingProperty })}
                  >
                    Approve Listing
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => setPendingAction({ kind: "reject", property: inspectingProperty })}
                  >
                    Reject Listing
                  </button>
                </>
              )}
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => setInspectingProperty(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={modalConfig != null}
        title={modalConfig?.title ?? ""}
        message={modalConfig?.message ?? ""}
        confirmLabel={modalConfig?.confirmLabel ?? "Confirm"}
        variant={modalConfig?.variant ?? "primary"}
        busy={actionBusy}
        onConfirm={handleConfirmAction}
        onCancel={() => setPendingAction(null)}
      />
    </div>
  );
};

const StatusBadgeDot: React.FC<{ status: string }> = ({ status }) => (
  <span className={getStatusClass(status)}>{status}</span>
);
