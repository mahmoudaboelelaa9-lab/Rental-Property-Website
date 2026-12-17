import React, { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { SubBanner } from "../../../components/banner/SubBanner";
import { PageSeo } from "../../../components/common/PageSeo";
import { Layout } from "../../../components/layout/Layout";
import { LongSection } from "../../../components/section/LongSection";
import { QuickInfoSection } from "../../../components/section/QuickInfoSection";
import { useAuthQuery } from "../../../hooks/useAuthQuery";
import { LandlordInspectionAPIs } from "../../../services/apis/landlord/LandlordInspectionAPIs";
import { getErrorMessage } from "../../../utils/ErrorHandling";
import { formatCurrency, formatDate } from "../../../utils/Formatter";
import { getLocalTodayStr } from "../../../utils/validation";
import styles from "./LandlordInspectionCreatePage.module.css";

export const LandlordInspectionCreatePage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const preselectedLeaseId = searchParams.get("leaseId") ?? "";

  const {
    data: leases,
    loading: loadingLeases,
    error: leasesError,
  } = useAuthQuery((signal) => LandlordInspectionAPIs.getEligibleLeases(signal), []);

  const [leaseId, setLeaseId] = useState(preselectedLeaseId);
  const [inspectionDate, setInspectionDate] = useState(getLocalTodayStr());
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
      setSubmitError("Please select a lease.");
      return;
    }

    setSubmitting(true);
    try {
      const created = await LandlordInspectionAPIs.createReport({
        leaseId: Number(leaseId),
        inspectionDate: inspectionDate || null,
        description: description.trim() || null,
      });
      navigate(`/landlord/inspections/${created.reportId}`);
    } catch (err) {
      setSubmitError(getErrorMessage(err, "Failed to create inspection report."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Layout
      banner={
        <SubBanner
          title="Create Move-Out Inspection Report"
          subtitle="Start a new move-out inspection for one of your lease contracts"
          backTo="/landlord/inspections"
          backLabel="Back to Inspections"
        />
      }
    >
      <PageSeo
        title="New Inspection Report"
        description="Create a move-out inspection report for a rented property lease."
      />

      {(leasesError || submitError) && (
        <div className="alert alert-error">{submitError || leasesError}</div>
      )}

      <div className="contentGrid">
        <LongSection title="Inspection Details">
          {loadingLeases ? (
            <p className="subtitle">Loading eligible leases...</p>
          ) : !leases || leases.length === 0 ? (
            <div>
              <p className="subtitle">
                All of your leases already have an inspection report, or you have no leases yet.
              </p>
              <Link to="/landlord/inspections" className="btn btn-outline">
                Return to Inspections
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className={styles.formCard}>
              <label>
                Select Lease Contract *
                <select
                  required
                  value={leaseId}
                  onChange={(e) => setLeaseId(e.target.value)}
                >
                  {leases.map((l) => (
                    <option key={l.leaseId} value={l.leaseId}>
                      {l.propertyAddress} ({l.district}) — Tenant: {l.tenantName} [{l.status}]
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Inspection Date *
                <input
                  type="date"
                  required
                  min="2000-01-01"
                  value={inspectionDate}
                  onChange={(e) => setInspectionDate(e.target.value)}
                />
              </label>

              <label>
                Inspection Summary / Notes (Optional)
                <textarea
                  rows={4}
                  maxLength={500}
                  placeholder="General condition notes, keys returned, meter readings..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </label>

              <div className={styles.actionsRow}>
                <Link to="/landlord/inspections" className="btn btn-outline">
                  Cancel
                </Link>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? "Creating..." : "Create Report & Add Damages"}
                </button>
              </div>
            </form>
          )}
        </LongSection>

        <QuickInfoSection
          title="Selected Lease Summary"
          items={
            selectedLease
              ? [
                  { label: "Property", value: selectedLease.propertyAddress },
                  { label: "District", value: selectedLease.district },
                  { label: "Tenant", value: selectedLease.tenantName },
                  { label: "Status", value: selectedLease.status },
                  {
                    label: "Period",
                    value: `${formatDate(selectedLease.startDate)} – ${formatDate(selectedLease.endDate)}`,
                  },
                  { label: "Security Deposit", value: formatCurrency(selectedLease.securityDeposit) },
                ]
              : [{ label: "Lease", value: "None selected" }]
          }
        />
      </div>
    </Layout>
  );
};
