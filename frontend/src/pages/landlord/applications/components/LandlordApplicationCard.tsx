import React, { useState } from "react";
import { InlineSpinner } from "../../../../components/skeleton";
import { useToast } from "../../../../hooks/useToast";
import { queryClient } from "../../../../hooks/queryClient";
import { queryKeys } from "../../../../hooks/queryKeys";
import { getErrorMessage } from "../../../../utils/ErrorHandling";
import { getLocalTodayStr } from "../../../../utils/validation";
import {
  blockInvalidNumericKeys,
  MAX_NUMERIC_VALUE,
  validateNumberRange,
} from "../../../../utils/validation";
import { applicationsApi } from "../../../../services/apis/shared/ApplicationAPIs";
import type { RentalApplicationItem } from "../../../../types/dtos/ApplicationDtos";

interface LandlordApplicationCardProps {
  application: RentalApplicationItem;
  mode: "approve" | "reject";
  onCancel: () => void;
  onDecided: () => void;
}

function getOneYearLaterStr(start: string): string {
  const base = start ? new Date(start) : new Date();
  base.setFullYear(base.getFullYear() + 1);
  const y = base.getFullYear();
  const m = String(base.getMonth() + 1).padStart(2, "0");
  const d = String(base.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export const LandlordApplicationCard: React.FC<LandlordApplicationCardProps> = ({
  application,
  mode,
  onCancel,
  onDecided,
}) => {
  const toast = useToast();
  const defaultStart = application.moveInDate || getLocalTodayStr();

  const [startDate, setStartDate] = useState(defaultStart);
  const [endDate, setEndDate] = useState(getOneYearLaterStr(defaultStart));
  const [securityDeposit, setSecurityDeposit] = useState(
    application.monthlyRent != null ? String(application.monthlyRent) : "0"
  );
  const [terms, setTerms] = useState("Standard 12-month residential lease terms.");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  const handleDecisionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");

    if (mode === "approve") {
      if (!startDate || !endDate || endDate <= startDate) {
        setFormError("Lease end date must be after start date.");
        return;
      }
      const depositErr = validateNumberRange(
        securityDeposit,
        "Security deposit",
        0,
        MAX_NUMERIC_VALUE
      );
      if (depositErr) {
        setFormError(depositErr);
        return;
      }
    }

    setSubmitting(true);
    try {
      const res = await applicationsApi.decide(application.applicationId, {
        isApproved: mode === "approve",
        startDate: mode === "approve" ? startDate : null,
        endDate: mode === "approve" ? endDate : null,
        securityDeposit: mode === "approve" ? Number(securityDeposit || 0) : null,
        termsAndConditions: mode === "approve" ? terms.trim() || null : null,
        notes: notes.trim() || null,
      });

      toast.success(res.message || "Decision processed successfully.");
      await queryClient.invalidateQueries({ queryKey: queryKeys.applications.all });
      await queryClient.invalidateQueries({ queryKey: queryKeys.leases.all });
      await queryClient.invalidateQueries({ queryKey: queryKeys.properties.all });
      onDecided();
    } catch (err) {
      setFormError(getErrorMessage(err, "Failed to process application decision."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="card" style={{ marginBottom: "1.5rem" }}>
      <h3>{mode === "approve" ? "Approve Application & Create Lease" : "Reject Application"}</h3>
      <p className="subtitle" style={{ marginBottom: "1rem" }}>
        Applicant: <strong>{application.tenantName}</strong> · Property:{" "}
        <strong>{application.propertyAddress}</strong>
      </p>

      {formError && (
        <div className="alert alert-error" role="alert">
          {formError}
        </div>
      )}

      <form onSubmit={handleDecisionSubmit} className="form" noValidate>
        {mode === "approve" && (
          <>
            <div className="form-row">
              <label htmlFor="decide-start-date">
                Lease Start Date *
                <input
                  id="decide-start-date"
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </label>
              <label htmlFor="decide-end-date">
                Lease End Date *
                <input
                  id="decide-end-date"
                  type="date"
                  required
                  min={startDate}
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </label>
            </div>

            <label htmlFor="decide-deposit">
              Security Deposit (EGP)
              <input
                id="decide-deposit"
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

            <label htmlFor="decide-terms">
              Terms & Conditions
              <textarea
                id="decide-terms"
                rows={3}
                maxLength={1000}
                value={terms}
                onChange={(e) => setTerms(e.target.value)}
              />
            </label>
          </>
        )}

        <label htmlFor="decide-notes">
          Decision Notes (Optional)
          <textarea
            id="decide-notes"
            rows={2}
            maxLength={500}
            placeholder={
              mode === "approve"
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
            className={mode === "approve" ? "btn btn-success" : "btn btn-danger"}
            disabled={submitting}
          >
            {submitting && <InlineSpinner />}
            {submitting
              ? "Processing..."
              : mode === "approve"
                ? "Confirm Approval & Create Lease"
                : "Confirm Rejection"}
          </button>
          <button type="button" className="btn btn-outline" onClick={onCancel}>
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
};
