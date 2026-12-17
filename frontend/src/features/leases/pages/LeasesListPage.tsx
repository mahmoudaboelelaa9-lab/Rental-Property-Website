import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { extractErrorMessage } from "../../../api/axiosClient";
import { useAuth } from "../../../auth/AuthContext";
import { ConfirmDialog } from "../../../components/ConfirmDialog";
import { StatusBadge } from "../../../components/StatusBadge";
import { leasesApi } from "../api";
import { LEASE_STATUS_OPTIONS, type LeaseSummary } from "../types";

type PendingAction =
  | { kind: "request"; lease: LeaseSummary }
  | { kind: "cancel"; lease: LeaseSummary }
  | { kind: "approve"; lease: LeaseSummary }
  | { kind: "reject"; lease: LeaseSummary }
  | { kind: "terminate"; lease: LeaseSummary };

export const LeasesListPage: React.FC = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === "Admin";
  const isLandlord = user?.role === "Landlord";
  const isTenant = user?.role === "Tenant";
  const detailBasePath = isAdmin
    ? "/admin/leases"
    : isLandlord
    ? "/landlord/leases"
    : "/leases";

  const [leases, setLeases] = useState<LeaseSummary[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [pendingTerminationCount, setPendingTerminationCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  const fetchLeases = async (activeStatus = statusFilter) => {
    setLoading(true);
    setError("");
    try {
      const data = isAdmin
        ? await leasesApi.getAllAdminLeases(activeStatus || undefined)
        : await leasesApi.getMyLeases(activeStatus || undefined);
      setLeases(data);

      if (isAdmin) {
        if (!activeStatus) {
          setPendingTerminationCount(
            data.filter((l) => l.status === "Pending Termination").length
          );
        } else if (activeStatus === "Pending Termination") {
          setPendingTerminationCount(data.length);
        } else {
          const pendingList = await leasesApi.getAllAdminLeases("Pending Termination");
          setPendingTerminationCount(pendingList.length);
        }
      }
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load lease contracts."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLeases(statusFilter);
  }, [isAdmin, statusFilter]);

  const handleConfirmAction = async () => {
    if (!pendingAction) return;
    setActionBusy(true);
    setError("");
    setSuccess("");
    try {
      const { kind, lease } = pendingAction;
      if (kind === "request") {
        await leasesApi.requestLeaseTermination(lease.leaseId);
        setSuccess(
          `Termination requested for ${lease.propertyAddress}. Awaiting Admin approval.`
        );
      } else if (kind === "cancel") {
        await leasesApi.cancelLeaseTerminationRequest(lease.leaseId);
        setSuccess(
          `Termination request cancelled for ${lease.propertyAddress}. Lease is Active again.`
        );
      } else if (kind === "approve") {
        const updated = await leasesApi.approveLeaseTermination(lease.leaseId);
        setSuccess(
          `Termination approved for ${lease.propertyAddress}. Property status is now ${updated.property.status}.`
        );
      } else if (kind === "reject") {
        await leasesApi.rejectLeaseTermination(lease.leaseId);
        setSuccess(
          `Termination request rejected for ${lease.propertyAddress}. Lease returned to Active.`
        );
      } else if (kind === "terminate") {
        const updated = await leasesApi.terminate(lease.leaseId);
        setSuccess(
          `Lease terminated for ${lease.propertyAddress}. Property status is now ${updated.property.status}.`
        );
      }
      setPendingAction(null);
      await fetchLeases(statusFilter);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to process lease action."));
      setPendingAction(null);
    } finally {
      setActionBusy(false);
    }
  };

  const dialogConfig = (() => {
    if (!pendingAction) return null;
    const target = pendingAction.lease.propertyAddress;
    switch (pendingAction.kind) {
      case "request":
        return {
          title: "Request Lease Termination",
          message: `Submitting this request will mark the lease for "${target}" as Pending Termination until an Admin reviews and approves it.`,
          confirmLabel: "Submit Termination Request",
          confirmVariant: "warning" as const,
        };
      case "cancel":
        return {
          title: "Cancel Termination Request",
          message: `Cancel your pending termination request for "${target}"? The lease will return to Active status.`,
          confirmLabel: "Cancel Request",
          confirmVariant: "primary" as const,
        };
      case "approve":
        return {
          title: "Approve Lease Termination",
          message: `Approve termination for "${target}"? The lease will be marked Terminated and the property will return to Available (if no other ongoing lease exists).`,
          confirmLabel: "Approve Termination",
          confirmVariant: "danger" as const,
        };
      case "reject":
        return {
          title: "Reject Termination Request",
          message: `Reject the landlord's termination request for "${target}"? The lease will return to Active and the property will remain Rented.`,
          confirmLabel: "Reject Request",
          confirmVariant: "primary" as const,
        };
      case "terminate":
        return {
          title: "Directly Terminate Lease",
          message: `Directly terminate the active lease for "${target}"? The lease will be marked Terminated and the property will return to Available (if no other ongoing lease exists).`,
          confirmLabel: "Terminate Lease",
          confirmVariant: "danger" as const,
        };
    }
  })();

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h2>{isAdmin ? "All Lease Contracts" : "My Lease Contracts"}</h2>
          <p className="subtitle">
            {isAdmin
              ? "Review termination requests, edit lease terms, or directly terminate active contracts"
              : isLandlord
              ? "Manage your active leases, occupants, and submit termination requests for Admin review"
              : "View your active and past lease contracts and registered occupants"}
          </p>
        </div>
        <button className="btn btn-outline" onClick={() => fetchLeases(statusFilter)}>
          Refresh
        </button>
      </div>

      {isAdmin && pendingTerminationCount > 0 && (
        <div className="pending-banner">
          <div>
            <strong>
              {pendingTerminationCount} Pending Termination{" "}
              {pendingTerminationCount === 1 ? "Request" : "Requests"}
            </strong>{" "}
            awaiting Admin review.
          </div>
          {statusFilter !== "Pending Termination" ? (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setStatusFilter("Pending Termination")}
            >
              Review Pending Requests
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => setStatusFilter("")}
            >
              Show All Leases
            </button>
          )}
        </div>
      )}

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <div className="card">
        <div className="toolbar">
          <select
            aria-label="Filter leases by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">All Statuses</option>
            {LEASE_STATUS_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
                {isAdmin && opt === "Pending Termination" && pendingTerminationCount > 0
                  ? ` (${pendingTerminationCount})`
                  : ""}
              </option>
            ))}
          </select>
          {statusFilter && (
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => setStatusFilter("")}
            >
              Clear Filter
            </button>
          )}
        </div>

        {loading ? (
          <p>Loading lease contracts...</p>
        ) : leases.length === 0 ? (
          <p className="subtitle" style={{ margin: 0 }}>
            {statusFilter
              ? `No lease contracts found with status "${statusFilter}".`
              : "No lease contracts found."}
          </p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Property</th>
                  <th>Tenant</th>
                  <th>Landlord</th>
                  <th>Period</th>
                  <th>Rent / Deposit</th>
                  <th>Occupants</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {leases.map((l) => (
                  <tr key={l.leaseId}>
                    <td>
                      <strong>{l.propertyAddress}</strong>
                      <div className="field-hint">{l.propertyDistrict}</div>
                    </td>
                    <td>{l.tenantName}</td>
                    <td>{l.landlordName}</td>
                    <td>
                      {l.startDate} → {l.endDate}
                    </td>
                    <td>
                      {l.monthlyRent != null ? `${l.monthlyRent.toLocaleString()} EGP/mo` : "—"}
                      <div className="field-hint">
                        Deposit:{" "}
                        {l.securityDeposit != null
                          ? `${l.securityDeposit.toLocaleString()} EGP`
                          : "0 EGP"}
                      </div>
                    </td>
                    <td>{l.occupantsCount}</td>
                    <td>
                      <StatusBadge status={l.status} />
                      {l.status === "Pending Termination" && isLandlord && (
                        <div className="field-hint">Awaiting Admin Approval</div>
                      )}
                      {l.status === "Pending Termination" && isTenant && (
                        <div className="field-hint">
                          Termination requested by landlord — awaiting Admin review
                        </div>
                      )}
                    </td>
                    <td>
                      <div className="action-row">
                        <Link
                          to={`${detailBasePath}/${l.leaseId}`}
                          className="btn btn-primary btn-sm"
                        >
                          Manage
                        </Link>

                        {isLandlord && l.status === "Active" && (
                          <button
                            type="button"
                            className="btn btn-warning btn-sm"
                            onClick={() => setPendingAction({ kind: "request", lease: l })}
                          >
                            Request Termination
                          </button>
                        )}

                        {isLandlord && l.status === "Pending Termination" && (
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => setPendingAction({ kind: "cancel", lease: l })}
                          >
                            Cancel Request
                          </button>
                        )}

                        {isAdmin && l.status === "Pending Termination" && (
                          <>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={() => setPendingAction({ kind: "approve", lease: l })}
                            >
                              Approve Termination
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => setPendingAction({ kind: "reject", lease: l })}
                            >
                              Reject Request
                            </button>
                          </>
                        )}

                        {isAdmin && l.status === "Active" && (
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => setPendingAction({ kind: "terminate", lease: l })}
                          >
                            Terminate Lease
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={dialogConfig != null}
        title={dialogConfig?.title ?? ""}
        message={dialogConfig?.message ?? ""}
        confirmLabel={dialogConfig?.confirmLabel ?? "Confirm"}
        confirmVariant={dialogConfig?.confirmVariant ?? "primary"}
        busy={actionBusy}
        onConfirm={handleConfirmAction}
        onCancel={() => setPendingAction(null)}
      />
    </div>
  );
};
