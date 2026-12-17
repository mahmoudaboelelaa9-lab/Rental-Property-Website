import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { extractErrorMessage } from "../../../api/axiosClient";
import { useAuth } from "../../../auth/AuthContext";
import { ConfirmDialog } from "../../../components/ConfirmDialog";
import { StatusBadge } from "../../../components/StatusBadge";
import { RateTenantModal } from "../../../pages/landlord/reviews/RateTenantModal";
import { SubmitReviewModal } from "../../../pages/tenant/reviews/SubmitReviewModal";
import { LandlordReviewAPIs } from "../../../services/apis/landlord/LandlordReviewAPIs";
import { TenantReviewAPIs } from "../../../services/apis/tenant/TenantReviewAPIs";
import type {
  LandlordReviewItem,
  PropertyReviewItem,
  TenantReviewItem,
} from "../../../types/dtos/ReviewDtos";
import {
  blockInvalidNumericKeys,
  MAX_NUMERIC_VALUE,
  validateNumberRange,
} from "../../../utils/validation";
import { leasesApi } from "../api";
import type { LeaseDetail, LeaseOccupant } from "../types";

type LeaseActionKind = "request" | "cancel" | "approve" | "reject" | "terminate";

export const LeaseDetailsPage: React.FC = () => {
  const { leaseId } = useParams<{ leaseId: string }>();
  const { user } = useAuth();
  const isAdmin = user?.role === "Admin";
  const isLandlord = user?.role === "Landlord";
  const isTenant = user?.role === "Tenant";
  const listPath = isAdmin
    ? "/admin/leases"
    : isLandlord
    ? "/landlord/leases"
    : "/leases";

  const [lease, setLease] = useState<LeaseDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Termination confirmation dialog state
  const [pendingAction, setPendingAction] = useState<LeaseActionKind | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  // Admin edit state
  const [editStartDate, setEditStartDate] = useState("");
  const [editEndDate, setEditEndDate] = useState("");
  const [editDeposit, setEditDeposit] = useState("0");
  const [editTerms, setEditTerms] = useState("");
  const [savingLease, setSavingLease] = useState(false);

  // Occupant form state (add or edit)
  const [editingOccupantNo, setEditingOccupantNo] = useState<number | null>(null);
  const [fname, setFname] = useState("");
  const [lname, setLname] = useState("");
  const [relationship, setRelationship] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [savingOccupant, setSavingOccupant] = useState(false);

  // Review modals state
  const [tenantReviewModalOpen, setTenantReviewModalOpen] = useState(false);
  const [existingPropReview, setExistingPropReview] = useState<PropertyReviewItem | null>(null);
  const [existingLandlordReview, setExistingLandlordReview] = useState<LandlordReviewItem | null>(null);
  const [rateTenantModalOpen, setRateTenantModalOpen] = useState(false);
  const [existingTenantRating, setExistingTenantRating] = useState<TenantReviewItem | null>(null);

  const applyLeaseData = (data: LeaseDetail) => {
    setLease(data);
    setEditStartDate(data.startDate);
    setEditEndDate(data.endDate);
    setEditDeposit(String(data.securityDeposit ?? 0));
    setEditTerms(data.termsAndConditions || "");
  };

  const fetchLease = async () => {
    if (!leaseId) return;
    setLoading(true);
    setError("");
    try {
      const data = await leasesApi.getById(Number(leaseId));
      applyLeaseData(data);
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

    const depositErr = validateNumberRange(
      editDeposit,
      "Security deposit",
      0,
      MAX_NUMERIC_VALUE
    );
    if (depositErr) {
      setError(depositErr);
      return;
    }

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

  const handleConfirmLeaseAction = async () => {
    if (!lease || !pendingAction) return;
    setError("");
    setSuccess("");
    setActionBusy(true);
    try {
      let updated: LeaseDetail;
      if (pendingAction === "request") {
        updated = await leasesApi.requestLeaseTermination(lease.leaseId);
        setSuccess("Termination request submitted. Lease is now Pending Termination awaiting Admin approval.");
      } else if (pendingAction === "cancel") {
        updated = await leasesApi.cancelLeaseTerminationRequest(lease.leaseId);
        setSuccess("Termination request cancelled. Lease is Active again.");
      } else if (pendingAction === "approve") {
        updated = await leasesApi.approveLeaseTermination(lease.leaseId);
        setSuccess(
          `Termination approved. Lease is Terminated and property status is now ${updated.property.status}.`
        );
      } else if (pendingAction === "reject") {
        updated = await leasesApi.rejectLeaseTermination(lease.leaseId);
        setSuccess("Termination request rejected. Lease returned to Active status.");
      } else {
        updated = await leasesApi.terminate(lease.leaseId);
        setSuccess(
          `Lease terminated. Property status is now ${updated.property.status}.`
        );
      }
      applyLeaseData(updated);
      setPendingAction(null);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to process lease action."));
      setPendingAction(null);
    } finally {
      setActionBusy(false);
    }
  };

  const resetOccupantForm = () => {
    setEditingOccupantNo(null);
    setFname("");
    setLname("");
    setRelationship("");
    setDateOfBirth("");
  };

  const startEditOccupant = (occ: LeaseOccupant) => {
    setEditingOccupantNo(occ.occupantNo);
    setFname(occ.fname);
    setLname(occ.lname);
    setRelationship(occ.relationship || "");
    setDateOfBirth(occ.dateOfBirth || "");
    setError("");
    setSuccess("");
  };

  const handleSaveOccupant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lease) return;
    setError("");
    setSuccess("");
    setSavingOccupant(true);
    try {
      const payload = {
        fname: fname.trim(),
        lname: lname.trim(),
        relationship: relationship.trim() || null,
        dateOfBirth: dateOfBirth || null,
      };
      if (editingOccupantNo != null) {
        await leasesApi.updateOccupant(lease.leaseId, editingOccupantNo, payload);
        setSuccess("Occupant updated successfully.");
      } else {
        await leasesApi.addOccupant(lease.leaseId, payload);
        setSuccess("Occupant added successfully.");
      }
      resetOccupantForm();
      await fetchLease();
    } catch (err) {
      setError(
        extractErrorMessage(
          err,
          editingOccupantNo != null ? "Failed to update occupant." : "Failed to add occupant."
        )
      );
    } finally {
      setSavingOccupant(false);
    }
  };

  const handleRemoveOccupant = async (occupantNo: number) => {
    if (!lease) return;
    if (!window.confirm("Remove this occupant from the lease?")) return;
    setError("");
    setSuccess("");
    try {
      await leasesApi.removeOccupant(lease.leaseId, occupantNo);
      if (editingOccupantNo === occupantNo) {
        resetOccupantForm();
      }
      setSuccess("Occupant removed.");
      await fetchLease();
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to remove occupant."));
    }
  };

  const openTenantWriteReview = async () => {
    if (!lease) return;
    try {
      const overview = await TenantReviewAPIs.getMyOverview();
      setExistingPropReview(
        overview.propertyReviews.find((r) => r.propertyId === lease.property.propertyId) ?? null
      );
      setExistingLandlordReview(
        overview.landlordReviews.find((r) => r.landlordId === lease.property.landlordId) ?? null
      );
    } catch {
      setExistingPropReview(null);
      setExistingLandlordReview(null);
    }
    setTenantReviewModalOpen(true);
  };

  const openLandlordRateTenant = async () => {
    if (!lease) return;
    try {
      const summary = await LandlordReviewAPIs.getTenantReviews(lease.tenantId, {
        page: 1,
        pageSize: 1,
      });
      setExistingTenantRating(summary.myReview ?? null);
    } catch {
      setExistingTenantRating(null);
    }
    setRateTenantModalOpen(true);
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
  const isPendingTermination = lease.status === "Pending Termination";
  const isOngoing = isActive || isPendingTermination;
  const canEditOccupants = isOngoing && (isTenant || isLandlord || isAdmin);
  const totalHeadcount = 1 + lease.occupants.length;

  const dialogConfig = (() => {
    switch (pendingAction) {
      case "request":
        return {
          title: "Request Lease Termination",
          message:
            "Submitting this request will mark the lease as Pending Termination until an Admin reviews and approves it.",
          confirmLabel: "Submit Termination Request",
          confirmVariant: "warning" as const,
        };
      case "cancel":
        return {
          title: "Cancel Termination Request",
          message:
            "Are you sure you want to withdraw this termination request? The lease will return to Active status.",
          confirmLabel: "Cancel Request",
          confirmVariant: "primary" as const,
        };
      case "approve":
        return {
          title: "Approve Lease Termination",
          message:
            "Approving this request will terminate the lease and return the property to Available (if no other ongoing lease exists).",
          confirmLabel: "Approve Termination",
          confirmVariant: "danger" as const,
        };
      case "reject":
        return {
          title: "Reject Termination Request",
          message:
            "Rejecting this request will return the lease to Active status and keep the property as Rented.",
          confirmLabel: "Reject Request",
          confirmVariant: "primary" as const,
        };
      case "terminate":
        return {
          title: "Directly Terminate Lease",
          message:
            "Directly terminate this active lease? The lease will be marked Terminated and the property will return to Available (if no other ongoing lease exists).",
          confirmLabel: "Terminate Lease",
          confirmVariant: "danger" as const,
        };
      default:
        return null;
    }
  })();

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
          {isLandlord && isActive && (
            <button
              type="button"
              className="btn btn-warning"
              onClick={() => setPendingAction("request")}
            >
              Request Termination
            </button>
          )}
          {isLandlord && isPendingTermination && (
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => setPendingAction("cancel")}
            >
              Cancel Request
            </button>
          )}
          {isAdmin && isPendingTermination && (
            <>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => setPendingAction("approve")}
              >
                Approve Termination
              </button>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => setPendingAction("reject")}
              >
                Reject Request
              </button>
            </>
          )}
          {isAdmin && isActive && (
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => setPendingAction("terminate")}
            >
              Terminate Lease
            </button>
          )}
          {isTenant && (
            <>
              <Link to="/tenant/invoices" className="btn btn-primary">
                Pay Invoices
              </Link>
              {isOngoing && (
                <Link
                  to={`/tenant/maintenance/new?leaseId=${lease.leaseId}`}
                  className="btn btn-outline"
                >
                  Report Maintenance Issue
                </Link>
              )}
              <Link
                to={`/tenant/inspections/lease/${lease.leaseId}`}
                className="btn btn-outline"
              >
                Move-Out Settlement
              </Link>
              <Link to={`/tenant/complaints?leaseId=${lease.leaseId}`} className="btn btn-outline">
                File Complaint
              </Link>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => void openTenantWriteReview()}
              >
                Write Review
              </button>
            </>
          )}
          {isLandlord && (
            <>
              <Link
                to={`/landlord/inspections/new?leaseId=${lease.leaseId}`}
                className="btn btn-outline"
              >
                Move-Out Inspection
              </Link>
              <Link to={`/landlord/complaints?leaseId=${lease.leaseId}`} className="btn btn-outline">
                File Complaint
              </Link>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => void openLandlordRateTenant()}
              >
                Rate Tenant
              </button>
            </>
          )}
          <Link to={listPath} className="btn btn-outline">
            ← Back to Leases
          </Link>
        </div>
      </div>

      {isPendingTermination && isLandlord && (
        <div className="alert alert-warning">
          <strong>Pending Termination — Awaiting Admin Approval.</strong> The property remains{" "}
          <strong>{lease.property.status || "Rented"}</strong> until an Admin reviews and approves
          your termination request.
        </div>
      )}

      {isPendingTermination && isAdmin && (
        <div className="alert alert-warning">
          <strong>Termination Request Pending Review.</strong> The landlord requested early
          termination of this lease. Approve to terminate and release the property, or reject to
          return the lease to Active.
        </div>
      )}

      {isPendingTermination && isTenant && (
        <div className="alert alert-warning">
          <strong>Termination requested by landlord — awaiting Admin review.</strong> Your lease
          remains in effect until an Admin completes the review.
        </div>
      )}

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <div className="grid-two">
        <div className="card">
          <div className="property-card-top" style={{ marginBottom: "0.75rem" }}>
            <span className="district-tag">{lease.property.district}</span>
            <StatusBadge status={lease.status} />
          </div>

          <h3>Contract Summary</h3>
          <div className="form" style={{ marginTop: "0.75rem" }}>
            <p>
              <strong>Property:</strong>{" "}
              <Link to={`/properties/${lease.property.propertyId}`}>{lease.property.address}</Link>
              {lease.property.status && (
                <>
                  {" "}
                  <StatusBadge status={lease.property.status} />
                </>
              )}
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

          {isAdmin && isOngoing && (
            <>
              <hr className="divider" />
              <h3>Admin Lease Editor</h3>
              <form onSubmit={handleAdminSave} className="form" style={{ marginTop: "0.75rem" }} noValidate>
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
                    max={MAX_NUMERIC_VALUE}
                    step="0.01"
                    value={editDeposit}
                    onKeyDown={(e) => blockInvalidNumericKeys(e, true)}
                    onChange={(e) => setEditDeposit(e.target.value)}
                  />
                  <span className="field-hint">
                    Allowed range: 0 to {MAX_NUMERIC_VALUE.toLocaleString()} EGP.
                  </span>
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
            Additional Occupants ({lease.occupants.length} co-occupants · {totalHeadcount}
            {lease.property.maxOccupants != null
              ? ` / ${lease.property.maxOccupants} total max`
              : " total"}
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
                    <th>Age</th>
                    {canEditOccupants && <th>Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {lease.occupants.map((occ) => (
                    <tr key={occ.occupantNo}>
                      <td>{occ.fullName}</td>
                      <td>{occ.relationship || "—"}</td>
                      <td>{occ.dateOfBirth || "—"}</td>
                      <td>{occ.age != null ? `${occ.age} yrs` : "—"}</td>
                      {canEditOccupants && (
                        <td>
                          <div className="action-row">
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => startEditOccupant(occ)}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={() => handleRemoveOccupant(occ.occupantNo)}
                            >
                              Remove
                            </button>
                          </div>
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
              <h4>{editingOccupantNo != null ? "Edit Occupant" : "Add Occupant"}</h4>
              <form onSubmit={handleSaveOccupant} className="form" style={{ marginTop: "0.75rem" }}>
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

                <div className="action-row">
                  <button type="submit" className="btn btn-primary" disabled={savingOccupant}>
                    {savingOccupant
                      ? "Saving..."
                      : editingOccupantNo != null
                      ? "Update Occupant"
                      : "Add Occupant"}
                  </button>
                  {editingOccupantNo != null && (
                    <button
                      type="button"
                      className="btn btn-outline"
                      onClick={resetOccupantForm}
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>
              </form>
            </>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={dialogConfig != null}
        title={dialogConfig?.title ?? ""}
        message={dialogConfig?.message ?? ""}
        confirmLabel={dialogConfig?.confirmLabel ?? "Confirm"}
        confirmVariant={dialogConfig?.confirmVariant ?? "primary"}
        busy={actionBusy}
        onConfirm={handleConfirmLeaseAction}
        onCancel={() => setPendingAction(null)}
      />

      <SubmitReviewModal
        open={tenantReviewModalOpen}
        propertyId={lease.property.propertyId}
        propertyAddress={lease.property.address}
        landlordId={lease.property.landlordId}
        landlordName={lease.property.landlordName}
        existingPropertyReview={existingPropReview}
        existingLandlordReview={existingLandlordReview}
        onSuccess={(msg) => setSuccess(msg)}
        onClose={() => setTenantReviewModalOpen(false)}
      />

      <RateTenantModal
        open={rateTenantModalOpen}
        tenantId={lease.tenantId}
        tenantName={lease.tenantName}
        existingReview={existingTenantRating}
        onSuccess={(msg) => setSuccess(msg)}
        onClose={() => setRateTenantModalOpen(false)}
      />
    </div>
  );
};
