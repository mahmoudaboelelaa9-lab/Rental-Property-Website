import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { extractErrorMessage } from "../../../api/axiosClient";
import { useAuth } from "../../../auth/AuthContext";
import { leasesApi } from "../api";
import type { LeaseDetail } from "../types";

function getStatusClass(status: string) {
  return `status-badge status-${status.toLowerCase().replace(/\s+/g, "-")}`;
}

export const LeaseDetailsPage: React.FC = () => {
  const { leaseId } = useParams<{ leaseId: string }>();
  const { user } = useAuth();
  const isAdmin = user?.role === "Admin";
  const listPath =
    user?.role === "Admin"
      ? "/admin/leases"
      : user?.role === "Landlord"
      ? "/landlord/leases"
      : "/leases";

  const [lease, setLease] = useState<LeaseDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Admin edit state
  const [editStartDate, setEditStartDate] = useState("");
  const [editEndDate, setEditEndDate] = useState("");
  const [editDeposit, setEditDeposit] = useState("0");
  const [editTerms, setEditTerms] = useState("");
  const [savingLease, setSavingLease] = useState(false);

  // Occupant form state
  const [fname, setFname] = useState("");
  const [lname, setLname] = useState("");
  const [relationship, setRelationship] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [addingOccupant, setAddingOccupant] = useState(false);

  const fetchLease = async () => {
    if (!leaseId) return;
    setLoading(true);
    setError("");
    try {
      const data = await leasesApi.getById(Number(leaseId));
      setLease(data);
      setEditStartDate(data.startDate);
      setEditEndDate(data.endDate);
      setEditDeposit(String(data.securityDeposit ?? 0));
      setEditTerms(data.termsAndConditions || "");
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load lease details."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLease();
  }, [leaseId]);

  const handleAdminSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lease) return;
    setError("");
    setSuccess("");
    setSavingLease(true);
    try {
      const res = await leasesApi.updateAsAdmin(lease.leaseId, {
        startDate: editStartDate || null,
        endDate: editEndDate,
        securityDeposit: Number(editDeposit || 0),
        termsAndConditions: editTerms.trim() || null,
      });
      setSuccess(res.message || "Lease updated.");
      await fetchLease();
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to update lease."));
    } finally {
      setSavingLease(false);
    }
  };

  const handleTerminate = async () => {
    if (!lease) return;
    if (!window.confirm("Terminate this active lease? The property will become Available again.")) {
      return;
    }
    setError("");
    setSuccess("");
    try {
      const res = await leasesApi.terminate(lease.leaseId);
      setSuccess(res.message || "Lease terminated.");
      await fetchLease();
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to terminate lease."));
    }
  };

  const handleAddOccupant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lease) return;
    setError("");
    setSuccess("");
    setAddingOccupant(true);
    try {
      await leasesApi.addOccupant(lease.leaseId, {
        fname: fname.trim(),
        lname: lname.trim(),
        relationship: relationship.trim() || null,
        dateOfBirth: dateOfBirth || null,
      });
      setFname("");
      setLname("");
      setRelationship("");
      setDateOfBirth("");
      setSuccess("Occupant added successfully.");
      await fetchLease();
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to add occupant."));
    } finally {
      setAddingOccupant(false);
    }
  };

  const handleRemoveOccupant = async (occupantNo: number) => {
    if (!lease) return;
    if (!window.confirm("Remove this occupant from the lease?")) return;
    setError("");
    setSuccess("");
    try {
      await leasesApi.removeOccupant(lease.leaseId, occupantNo);
      setSuccess("Occupant removed.");
      await fetchLease();
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to remove occupant."));
    }
  };

  if (loading) {
    return (
      <div className="page-container">
        <p>Loading lease contract...</p>
      </div>
    );
  }

  if (!lease) {
    return (
      <div className="page-container">
        <div className="alert alert-error">{error || "Lease not found."}</div>
        <Link to={listPath} className="btn btn-outline">
          ← Back to Leases
        </Link>
      </div>
    );
  }

  const isActive = lease.status === "Active";
  const canTerminate = isActive && (user?.role === "Admin" || user?.role === "Landlord");
  const canEditOccupants = isActive && (user?.role === "Landlord" || user?.role === "Admin");

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h2>Lease Contract Details</h2>
          <p className="subtitle">
            {lease.property.address} ({lease.property.district})
          </p>
        </div>
        <div className="action-row">
          {canTerminate && (
            <button className="btn btn-danger" onClick={handleTerminate}>
              Terminate Lease
            </button>
          )}
          <Link to={listPath} className="btn btn-outline">
            ← Back to Leases
          </Link>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <div className="grid-two">
        <div className="card">
          <div className="property-card-top" style={{ marginBottom: "0.75rem" }}>
            <span className="district-tag">{lease.property.district}</span>
            <span className={getStatusClass(lease.status)}>{lease.status}</span>
          </div>

          <h3>Contract Summary</h3>
          <div className="form" style={{ marginTop: "0.75rem" }}>
            <p>
              <strong>Property:</strong>{" "}
              <Link to={`/properties/${lease.property.propertyId}`}>{lease.property.address}</Link>
            </p>
            <p>
              <strong>Tenant:</strong>{" "}
              <Link to={`/users/${lease.tenantId}`}>{lease.tenantName}</Link>
            </p>
            <p>
              <strong>Landlord:</strong>{" "}
              <Link to={`/users/${lease.property.landlordId}`}>{lease.property.landlordName}</Link>
            </p>
            <p>
              <strong>Lease Period:</strong> {lease.startDate} to {lease.endDate}
            </p>
            <p>
              <strong>Monthly Rent:</strong>{" "}
              {lease.monthlyRent != null ? `${lease.monthlyRent.toLocaleString()} EGP` : "—"}
            </p>
            <p>
              <strong>Security Deposit:</strong>{" "}
              {lease.securityDeposit != null
                ? `${lease.securityDeposit.toLocaleString()} EGP`
                : "0 EGP"}
            </p>
            <p>
              <strong>Max Occupants Allowed:</strong> {lease.property.maxOccupants ?? "Unlimited"}
            </p>
            <p>
              <strong>Terms & Conditions:</strong> {lease.termsAndConditions || "—"}
            </p>
          </div>

          {isAdmin && isActive && (
            <>
              <hr className="divider" />
              <h3>Admin Lease Editor</h3>
              <form onSubmit={handleAdminSave} className="form" style={{ marginTop: "0.75rem" }}>
                <div className="form-row">
                  <label>
                    Start Date
                    <input
                      type="date"
                      value={editStartDate}
                      onChange={(e) => setEditStartDate(e.target.value)}
                    />
                  </label>
                  <label>
                    End Date *
                    <input
                      type="date"
                      required
                      value={editEndDate}
                      onChange={(e) => setEditEndDate(e.target.value)}
                    />
                  </label>
                </div>

                <label>
                  Security Deposit (EGP)
                  <input
                    type="number"
                    min={0}
                    max={100000000}
                    step="0.01"
                    value={editDeposit}
                    onChange={(e) => setEditDeposit(e.target.value)}
                  />
                </label>

                <label>
                  Terms & Conditions
                  <textarea
                    rows={3}
                    maxLength={1000}
                    value={editTerms}
                    onChange={(e) => setEditTerms(e.target.value)}
                  />
                </label>

                <button type="submit" className="btn btn-primary" disabled={savingLease}>
                  {savingLease ? "Saving..." : "Update Lease Terms"}
                </button>
              </form>
            </>
          )}
        </div>

        <div className="card">
          <h3>
            Additional Occupants ({lease.occupants.length}
            {lease.property.maxOccupants != null
              ? ` / ${lease.property.maxOccupants} max`
              : ""}
            )
          </h3>

          {lease.occupants.length === 0 ? (
            <p className="subtitle" style={{ marginTop: "0.5rem" }}>
              No additional occupants registered on this lease.
            </p>
          ) : (
            <div className="table-wrap" style={{ marginTop: "0.75rem" }}>
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Relationship</th>
                    <th>Date of Birth</th>
                    {canEditOccupants && <th>Action</th>}
                  </tr>
                </thead>
                <tbody>
                  {lease.occupants.map((occ) => (
                    <tr key={occ.occupantNo}>
                      <td>{occ.fullName}</td>
                      <td>{occ.relationship || "—"}</td>
                      <td>{occ.dateOfBirth || "—"}</td>
                      {canEditOccupants && (
                        <td>
                          <button
                            className="btn btn-danger btn-sm"
                            onClick={() => handleRemoveOccupant(occ.occupantNo)}
                          >
                            Remove
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {canEditOccupants && (
            <>
              <hr className="divider" />
              <h4>Add Occupant</h4>
              <form onSubmit={handleAddOccupant} className="form" style={{ marginTop: "0.75rem" }}>
                <div className="form-row">
                  <label>
                    First Name *
                    <input required value={fname} onChange={(e) => setFname(e.target.value)} />
                  </label>
                  <label>
                    Last Name *
                    <input required value={lname} onChange={(e) => setLname(e.target.value)} />
                  </label>
                </div>

                <div className="form-row">
                  <label>
                    Relationship
                    <select
                      value={relationship}
                      onChange={(e) => setRelationship(e.target.value)}
                    >
                      <option value="">Not specified</option>
                      <option value="Spouse">Spouse</option>
                      <option value="Child">Child</option>
                      <option value="Son">Son</option>
                      <option value="Daughter">Daughter</option>
                      <option value="Sibling">Sibling</option>
                      <option value="Parent">Parent</option>
                    </select>
                  </label>
                  <label>
                    Date of Birth
                    <input
                      type="date"
                      value={dateOfBirth}
                      onChange={(e) => setDateOfBirth(e.target.value)}
                    />
                  </label>
                </div>

                <button type="submit" className="btn btn-primary" disabled={addingOccupant}>
                  {addingOccupant ? "Adding..." : "Add Occupant"}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
