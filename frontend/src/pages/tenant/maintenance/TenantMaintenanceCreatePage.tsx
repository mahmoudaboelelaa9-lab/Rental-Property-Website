import React, { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { SubBanner } from "../../../components/banner/SubBanner";
import { PageSeo } from "../../../components/common/PageSeo";
import { Layout } from "../../../components/layout/Layout";
import { LongSection } from "../../../components/section/LongSection";
import { QuickInfoSection } from "../../../components/section/QuickInfoSection";
import { useAuthQuery } from "../../../hooks/useAuthQuery";
import { TenantMaintenanceAPIs } from "../../../services/apis/tenant/TenantMaintenanceAPIs";
import { getErrorMessage } from "../../../utils/ErrorHandling";
import { formatDate } from "../../../utils/Formatter";
import styles from "./TenantMaintenanceCreatePage.module.css";

export const TenantMaintenanceCreatePage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const preselectedLeaseId = searchParams.get("leaseId") ?? "";

  const {
    data: leases,
    loading: loadingLeases,
    error: leasesError,
  } = useAuthQuery((signal) => TenantMaintenanceAPIs.getMyActiveLeases(signal), []);

  const [leaseId, setLeaseId] = useState(preselectedLeaseId);
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  useEffect(() => {
    if (!leases || leases.length === 0) return;
    if (preselectedLeaseId && leases.some((l) => String(l.leaseId) === preselectedLeaseId)) {
      setLeaseId(preselectedLeaseId);
    } else if (!leaseId) {
      setLeaseId(String(leases[0].leaseId));
    }
  }, [leases, preselectedLeaseId, leaseId]);

  const selectedLease = (leases ?? []).find((l) => String(l.leaseId) === leaseId) ?? null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError("");

    if (!leaseId) {
      setSubmitError("Please select an active lease.");
      return;
    }

    const trimmed = description.trim();
    if (trimmed.length < 5 || trimmed.length > 500) {
      setSubmitError("Issue description must be between 5 and 500 characters.");
      return;
    }

    setSubmitting(true);
    try {
      const created = await TenantMaintenanceAPIs.createRequest({
        leaseId: Number(leaseId),
        description: trimmed,
      });
      navigate(`/tenant/maintenance/${created.reqId}`);
    } catch (err) {
      setSubmitError(getErrorMessage(err, "Failed to submit maintenance request."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Layout
      banner={
        <SubBanner
          title="Report Maintenance Issue"
          subtitle="Submit a repair request linked directly to one of your active rental leases"
          backTo="/tenant/maintenance"
          backLabel="Back to My Maintenance"
        />
      }
    >
      <PageSeo
        title="Report Maintenance"
        description="Submit a new maintenance request for your rented unit."
      />

      {(leasesError || submitError) && (
        <div className="alert alert-error">{submitError || leasesError}</div>
      )}

      <div className="contentGrid">
        <LongSection title="Maintenance Issue Details">
          {loadingLeases ? (
            <p className="subtitle">Loading your active leases...</p>
          ) : !leases || leases.length === 0 ? (
            <div>
              <p className="subtitle">
                You currently have no active leases eligible for submitting maintenance requests.
              </p>
              <Link to="/leases" className="btn btn-outline">
                View My Leases
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className={styles.formCard}>
              <label>
                Select Property / Active Lease *
                <select
                  required
                  value={leaseId}
                  onChange={(e) => setLeaseId(e.target.value)}
                >
                  {leases.map((l) => (
                    <option key={l.leaseId} value={l.leaseId}>
                      {l.propertyAddress} ({l.district}) — Landlord: {l.landlordName} [{l.status}]
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Issue Description *
                <textarea
                  required
                  rows={5}
                  minLength={5}
                  maxLength={500}
                  placeholder="Describe the issue, room location, and urgency (e.g., Kitchen sink pipe is leaking under the cabinet)..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
                <span className="field-hint">{description.trim().length} / 500 characters</span>
              </label>

              <div className={styles.actionsRow}>
                <Link to="/tenant/maintenance" className="btn btn-outline">
                  Cancel
                </Link>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? "Submitting..." : "Submit Maintenance Request"}
                </button>
              </div>
            </form>
          )}
        </LongSection>

        <QuickInfoSection
          title="Selected Lease"
          subtitle="Verified ownership before submission"
          items={
            selectedLease
              ? [
                  { label: "Property", value: selectedLease.propertyAddress },
                  { label: "District", value: selectedLease.district },
                  { label: "Landlord", value: selectedLease.landlordName },
                  { label: "Status", value: selectedLease.status },
                  {
                    label: "Lease Period",
                    value: `${formatDate(selectedLease.startDate)} – ${formatDate(selectedLease.endDate)}`,
                  },
                ]
              : [{ label: "Lease", value: "None selected" }]
          }
        />
      </div>
    </Layout>
  );
};
