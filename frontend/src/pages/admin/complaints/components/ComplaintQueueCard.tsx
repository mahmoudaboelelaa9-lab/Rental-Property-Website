import React from "react";
import { StatusBadge } from "../../../../components/StatusBadge";
import { formatDateTime } from "../../../../utils/Formatter";
import type { ComplaintItem } from "../../../../types/dtos/GovernanceDtos";

interface ComplaintQueueCardProps {
  complaint: ComplaintItem;
  onTransition: (
    complaint: ComplaintItem,
    nextStatus: "In Progress" | "Resolved" | "Dismissed"
  ) => void;
  onPenalty: (complaint: ComplaintItem) => void;
  onBan: (complaint: ComplaintItem) => void;
  onAdjustInvoice: (complaint: ComplaintItem) => void;
}

export const ComplaintQueueCard: React.FC<ComplaintQueueCardProps> = ({
  complaint: c,
  onTransition,
  onPenalty,
  onBan,
  onAdjustInvoice,
}) => {
  const isResolved = c.status === "Resolved";
  const isDismissed = c.status === "Dismissed";

  return (
    <tr>
      <td>
        <strong>{c.propertyAddress}</strong>
        <div className="field-hint">{c.district}</div>
        <div className="field-hint">
          Tenant: <strong>{c.tenantName}</strong> {c.tenantUserName ? `(@${c.tenantUserName})` : ""}
        </div>
        <div className="field-hint">
          Landlord: <strong>{c.landlordName}</strong>{" "}
          {c.landlordUserName ? `(@${c.landlordUserName})` : ""}
        </div>
      </td>
      <td style={{ maxWidth: 320 }}>
        <div style={{ marginBottom: "0.3rem" }}>
          <span className={`role-badge role-${c.filedBy.toLowerCase()}`}>Filed by {c.filedBy}</span>
          {c.penaltyCount > 0 && (
            <span className="field-hint" style={{ marginLeft: "0.45rem" }}>
              · {c.penaltyCount} {c.penaltyCount === 1 ? "penalty linked" : "penalties linked"}
            </span>
          )}
        </div>
        <div>{c.description}</div>
      </td>
      <td>
        <StatusBadge status={c.status} />
        <div className="field-hint" style={{ marginTop: "0.3rem" }}>
          {c.adminName ? `Handler: ${c.adminName}` : "Unassigned"}
        </div>
      </td>
      <td>
        <div>{formatDateTime(c.createdAt)}</div>
        {c.resolvedAt && <div className="field-hint">Closed: {formatDateTime(c.resolvedAt)}</div>}
      </td>
      <td>
        {isResolved ? (
          <span className="field-hint" style={{ fontWeight: 600 }}>
            Resolved (Read-Only)
          </span>
        ) : (
          <>
            <div className="action-row" style={{ marginBottom: "0.4rem" }}>
              {c.status === "Open" && (
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => onTransition(c, "In Progress")}
                >
                  Start Investigation
                </button>
              )}
              {isDismissed && (
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => onTransition(c, "In Progress")}
                >
                  Reopen (In Progress)
                </button>
              )}
              <button
                type="button"
                className="btn btn-success btn-sm"
                onClick={() => onTransition(c, "Resolved")}
              >
                Resolve
              </button>
              {!isDismissed && (
                <button
                  type="button"
                  className="btn btn-warning btn-sm"
                  onClick={() => onTransition(c, "Dismissed")}
                >
                  Dismiss
                </button>
              )}
            </div>

            <div className="action-row">
              <button type="button" className="btn btn-outline btn-sm" onClick={() => onPenalty(c)}>
                Impose Penalty
              </button>
              <button type="button" className="btn btn-danger btn-sm" onClick={() => onBan(c)}>
                Ban User
              </button>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => onAdjustInvoice(c)}
              >
                Adjust Tenant Invoice
              </button>
            </div>
          </>
        )}
      </td>
    </tr>
  );
};
