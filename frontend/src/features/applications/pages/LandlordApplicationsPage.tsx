import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { extractErrorMessage } from "../../../api/axiosClient";
import {
  blockInvalidNumericKeys,
  MAX_NUMERIC_VALUE,
  validateNumberRange,
} from "../../../utils/validation";
import { propertiesApi } from "../../properties/api";
import type { PropertyItem } from "../../properties/types";
import { applicationsApi } from "../api";
import type { RentalApplicationItem } from "../types";

function getStatusClass(status: string) {
  return `status-badge status-${status.toLowerCase().replace(/\s+/g, "-")}`;
}

function getLocalTodayStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getOneYearLaterStr(start: string): string {
  const base = start ? new Date(start) : new Date();
  base.setFullYear(base.getFullYear() + 1);
  const y = base.getFullYear();
  const m = String(base.getMonth() + 1).padStart(2, "0");
  const d = String(base.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export const LandlordApplicationsPage: React.FC = () => {
  const [applications, setApplications] = useState<RentalApplicationItem[]>([]);
  const [properties, setProperties] = useState<PropertyItem[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [propertyIdFilter, setPropertyIdFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [decidingApp, setDecidingApp] = useState<RentalApplicationItem | null>(null);
  const [decisionMode, setDecisionMode] = useState<"approve" | "reject">("approve");
  const [startDate, setStartDate] = useState(getLocalTodayStr());
  const [endDate, setEndDate] = useState(getOneYearLaterStr(getLocalTodayStr()));
  const [securityDeposit, setSecurityDeposit] = useState("");
  const [terms, setTerms] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const fetchApplications = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await applicationsApi.getLandlordApplications({
        status: statusFilter || undefined,
        propertyId: propertyIdFilter ? Number(propertyIdFilter) : undefined,
      });
      setApplications(data);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load incoming applications."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    propertiesApi.getLandlordProperties().then(setProperties).catch(() => {});
  }, []);

  useEffect(() => {
    void fetchApplications();
  }, [statusFilter, propertyIdFilter]);

  const openDecisionForm = (app: RentalApplicationItem, mode: "approve" | "reject") => {
    const defaultStart = app.moveInDate || getLocalTodayStr();
    setDecidingApp(app);
    setDecisionMode(mode);
    setStartDate(defaultStart);
    setEndDate(getOneYearLaterStr(defaultStart));
    setSecurityDeposit(app.monthlyRent != null ? String(app.monthlyRent) : "0");
    setTerms("Standard 12-month residential lease terms.");
    setNotes("");
    setError("");
    setSuccess("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDecisionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!decidingApp) return;

    setError("");
    setSuccess("");

    if (decisionMode === "approve") {
      const depositErr = validateNumberRange(
        securityDeposit,
        "Security deposit",
        0,
        MAX_NUMERIC_VALUE
      );
      if (depositErr) {
        setError(depositErr);
        return;
      }
    }

    setSubmitting(true);
    try {
      const res = await applicationsApi.decide(decidingApp.applicationId, {
        isApproved: decisionMode === "approve",
        startDate: decisionMode === "approve" ? startDate : null,
        endDate: decisionMode === "approve" ? endDate : null,
        securityDeposit: decisionMode === "approve" ? Number(securityDeposit || 0) : null,
        termsAndConditions: decisionMode === "approve" ? terms.trim() || null : null,
        notes: notes.trim() || null,
      });

      setSuccess(res.message);
      setDecidingApp(null);
      await fetchApplications();
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to process application decision."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h2>Incoming Rental Applications</h2>
          <p className="subtitle">Approve qualified tenants to generate leases or decline requests</p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      {decidingApp && (
        <div className="card" style={{ marginBottom: "1.5rem" }}>
          <h3>
            {decisionMode === "approve" ? "Approve Application & Create Lease" : "Reject Application"}
          </h3>
          <p className="subtitle" style={{ marginBottom: "1rem" }}>
            Applicant: <strong>{decidingApp.tenantName}</strong> · Property:{" "}
            <strong>{decidingApp.propertyAddress}</strong>
          </p>

          <form onSubmit={handleDecisionSubmit} className="form" noValidate>
            {decisionMode === "approve" && (
              <>
                <div className="form-row">
                  <label>
                    Lease Start Date *
                    <input
                      type="date"
                      required
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                    />
                  </label>
                  <label>
                    Lease End Date *
                    <input
                      type="date"
                      required
                      min={startDate}
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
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
                    value={securityDeposit}
                    onKeyDown={(e) => blockInvalidNumericKeys(e, true)}
                    onChange={(e) => setSecurityDeposit(e.target.value)}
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
                    value={terms}
                    onChange={(e) => setTerms(e.target.value)}
                  />
                </label>
              </>
            )}

            <label>
              Decision Notes (Optional)
              <textarea
                rows={2}
                maxLength={500}
                placeholder={
                  decisionMode === "approve"
                    ? "Welcome instructions or move-in details..."
                    : "Reason for declining this application..."
                }
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </label>

            <div className="action-row">
              <button
                type="submit"
                className={decisionMode === "approve" ? "btn btn-success" : "btn btn-danger"}
                disabled={submitting}
              >
                {submitting
                  ? "Processing..."
                  : decisionMode === "approve"
                  ? "Confirm Approval & Create Lease"
                  : "Confirm Rejection"}
              </button>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => setDecidingApp(null)}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="card">
        <div className="toolbar">
          <select
            aria-label="Filter applications by property"
            value={propertyIdFilter}
            onChange={(e) => setPropertyIdFilter(e.target.value)}
          >
            <option value="">All Properties ({properties.length})</option>
            {properties.map((p) => (
              <option key={p.propertyId} value={p.propertyId}>
                {p.address} ({p.district})
              </option>
            ))}
          </select>
          <select
            aria-label="Filter applications by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">All Statuses</option>
            <option value="Pending">Pending</option>
            <option value="Approved">Approved</option>
            <option value="Rejected">Rejected</option>
          </select>
          {(statusFilter || propertyIdFilter) && (
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => {
                setStatusFilter("");
                setPropertyIdFilter("");
              }}
            >
              Clear Filters
            </button>
          )}
          <button type="button" className="btn btn-outline" onClick={() => void fetchApplications()}>
            Refresh
          </button>
        </div>

        {loading ? (
          <p>Loading applications...</p>
        ) : applications.length === 0 ? (
          <p className="subtitle" style={{ margin: 0 }}>
            No rental applications received yet.
          </p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Tenant</th>
                  <th>Property</th>
                  <th>Applied On</th>
                  <th>Move-In / Rent</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {applications.map((app) => (
                  <tr key={app.applicationId}>
                    <td>
                      <Link to={`/landlord/tenants/${app.tenantId}`}>{app.tenantName}</Link>
                      <div className="field-hint">
                        {(app.tenantReviewCount ?? 0) > 0
                          ? `★ ${(app.tenantAvgRating ?? 0).toFixed(1)} (${app.tenantReviewCount} reviews)`
                          : "No tenant reviews yet"}
                      </div>
                    </td>
                    <td>
                      <Link to={`/properties/${app.propertyId}`}>{app.propertyAddress}</Link>
                      <div className="field-hint">{app.propertyDistrict}</div>
                    </td>
                    <td>{app.applicationDate}</td>
                    <td>
                      {app.moveInDate || "Flexible"}
                      <div className="field-hint">
                        {app.monthlyRent != null ? `${app.monthlyRent.toLocaleString()} EGP/mo` : "—"}
                      </div>
                    </td>
                    <td>
                      <span className={getStatusClass(app.status)}>{app.status}</span>
                    </td>
                    <td>
                      <div className="action-row">
                        {app.status === "Pending" && (
                          <>
                            <button
                              className="btn btn-success btn-sm"
                              onClick={() => openDecisionForm(app, "approve")}
                            >
                              Approve
                            </button>
                            <button
                              className="btn btn-danger btn-sm"
                              onClick={() => openDecisionForm(app, "reject")}
                            >
                              Reject
                            </button>
                          </>
                        )}
                        {app.leaseId != null && (
                          <Link
                            to={`/landlord/leases/${app.leaseId}`}
                            className="btn btn-outline btn-sm"
                          >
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
