import React from "react";
import { Link } from "react-router-dom";
import { StatusBadge } from "../../../../components/StatusBadge";
import type { LeaseSummary } from "../../../../types/dtos/LeaseDtos";
import type { LeaseActionTarget } from "./LeaseTerminationModals";

interface LeasesTableProps {
  leases: LeaseSummary[];
  detailBasePath: string;
  isAdmin: boolean;
  isLandlord: boolean;
  isTenant: boolean;
  onAction: (action: LeaseActionTarget) => void;
}

export const LeasesTable: React.FC<LeasesTableProps> = ({
  leases,
  detailBasePath,
  isAdmin,
  isLandlord,
  isTenant,
  onAction,
}) => {
  return (
    <div className="table-wrap">
      <table data-testid="leases-table">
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
                  <Link to={`${detailBasePath}/${l.leaseId}`} className="btn btn-primary btn-sm">
                    Manage
                  </Link>

                  {isLandlord && l.status === "Active" && (
                    <button
                      type="button"
                      className="btn btn-warning btn-sm"
                      onClick={() =>
                        onAction({
                          kind: "request",
                          leaseId: l.leaseId,
                          propertyAddress: l.propertyAddress,
                        })
                      }
                    >
                      Request Termination
                    </button>
                  )}

                  {isLandlord && l.status === "Pending Termination" && (
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() =>
                        onAction({
                          kind: "cancel",
                          leaseId: l.leaseId,
                          propertyAddress: l.propertyAddress,
                        })
                      }
                    >
                      Cancel Request
                    </button>
                  )}

                  {isAdmin && l.status === "Pending Termination" && (
                    <>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() =>
                          onAction({
                            kind: "approve",
                            leaseId: l.leaseId,
                            propertyAddress: l.propertyAddress,
                          })
                        }
                      >
                        Approve Termination
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() =>
                          onAction({
                            kind: "reject",
                            leaseId: l.leaseId,
                            propertyAddress: l.propertyAddress,
                          })
                        }
                      >
                        Reject Request
                      </button>
                    </>
                  )}

                  {isAdmin && l.status === "Active" && (
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      onClick={() =>
                        onAction({
                          kind: "terminate",
                          leaseId: l.leaseId,
                          propertyAddress: l.propertyAddress,
                        })
                      }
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
  );
};
