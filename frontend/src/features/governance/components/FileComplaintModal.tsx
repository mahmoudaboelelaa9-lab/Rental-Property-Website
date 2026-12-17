import React, { useEffect, useState } from "react";
import { extractErrorMessage } from "../../../api/axiosClient";
import { governanceApi } from "../api";
import type { ComplaintLeaseOption } from "../types";

interface Props {
  open: boolean;
  preselectedLeaseId?: number;
  onClose: () => void;
  onCreated: () => void;
}

export const FileComplaintModal: React.FC<Props> = ({
  open,
  preselectedLeaseId,
  onClose,
  onCreated,
}) => {
  const [leases, setLeases] = useState<ComplaintLeaseOption[]>([]);
  const [loadingLeases, setLoadingLeases] = useState(false);
  const [leaseId, setLeaseId] = useState<string>("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setError("");
    setDescription("");
    setLoadingLeases(true);

    governanceApi
      .getMyComplaintLeases()
      .then((data) => {
        setLeases(data);
        if (preselectedLeaseId && data.some((l) => l.leaseId === preselectedLeaseId)) {
          setLeaseId(String(preselectedLeaseId));
        } else if (data.length > 0) {
          setLeaseId(String(data[0].leaseId));
        } else {
          setLeaseId("");
        }
      })
      .catch((err) => {
        setError(extractErrorMessage(err, "Failed to load your lease contracts."));
      })
      .finally(() => setLoadingLeases(false));
  }, [open, preselectedLeaseId]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!leaseId) {
      setError("Please select a lease contract.");
      return;
    }

    const trimmed = description.trim();
    if (trimmed.length < 5 || trimmed.length > 500) {
      setError("Complaint description must be between 5 and 500 characters.");
      return;
    }

    setSubmitting(true);
    try {
      await governanceApi.fileComplaint({
        leaseId: Number(leaseId),
        description: trimmed,
      });
      onCreated();
      onClose();
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to submit complaint."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="file-complaint-title"
      onClick={() => !submitting && onClose()}
    >
      <div className="modal-card modal-card-lg" onClick={(e) => e.stopPropagation()}>
        <h3 id="file-complaint-title">File a Lease Complaint</h3>
        <p className="subtitle" style={{ marginBottom: "1rem" }}>
          Submit an issue to platform administrators for investigation and resolution.
        </p>

        {error && <div className="alert alert-error">{error}</div>}

        {loadingLeases ? (
          <p>Loading your leases...</p>
        ) : leases.length === 0 ? (
          <div className="alert alert-warning">
            You do not have any lease contracts to file a complaint against.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="form" noValidate>
            <label>
              Select Lease / Property *
              <select
                required
                value={leaseId}
                onChange={(e) => setLeaseId(e.target.value)}
              >
                {leases.map((l) => (
                  <option key={l.leaseId} value={l.leaseId}>
                    {l.propertyAddress} ({l.district}) — {l.counterpartyRole}: {l.counterpartyName} [{l.leaseStatus}]
                  </option>
                ))}
              </select>
            </label>

            <label>
              Complaint Details * (5–500 characters)
              <textarea
                rows={4}
                required
                minLength={5}
                maxLength={500}
                placeholder="Describe the issue clearly (dates, breach of agreement, behavior, or billing concern)..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
              <span className="field-hint">{description.trim().length} / 500 characters</span>
            </label>

            <div className="modal-actions">
              <button type="button" className="btn btn-outline" disabled={submitting} onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? "Submitting..." : "Submit Complaint"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
