import React from "react";
import { Link } from "react-router-dom";
import { EmptyState } from "../../../../components/common/EmptyState";
import { LongSection } from "../../../../components/section/LongSection";
import type { DamageRecord, InspectionReportDetail } from "../../../../types/dtos/InspectionDtos";
import { formatCurrency } from "../../../../utils/Formatter";
import styles from "../LandlordInspectionDetailPage.module.css";

interface DamageRecordsSectionProps {
  report: InspectionReportDetail;
  isFinalized?: boolean;
  busy: boolean;
  onEdit: (damage: DamageRecord) => void;
  onDelete: (damage: DamageRecord) => void;
  onConvert: (damage: DamageRecord) => void;
}

export const DamageRecordsSection: React.FC<DamageRecordsSectionProps> = ({
  report,
  isFinalized,
  busy,
  onEdit,
  onDelete,
  onConvert,
}) => {
  const locked = isFinalized ?? report.isFinalized;

  return (
    <LongSection
      title={`Itemized Damage Records (${report.damages.length})`}
      subtitle={
        locked
          ? "Inspection is finalized and locked; damage items can no longer be modified or converted"
          : "Convert any item to a Maintenance Request to track repairs & Expenses"
      }
    >
      {report.damages.length === 0 ? (
        <EmptyState
          title="No Damage Items Recorded"
          description="No damage items recorded yet. If there are no damages, the full deposit is due back to the tenant."
        />
      ) : (
        <div className={styles.tableWrap}>
          <table>
            <thead>
              <tr>
                <th>Description</th>
                <th>Cost</th>
                <th>Maintenance Link</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {report.damages.map((d) => (
                <tr key={`${d.reportId}-${d.itemNo}`}>
                  <td>
                    <strong>{d.description}</strong>
                  </td>
                  <td>
                    <strong>{formatCurrency(d.cost)}</strong>
                  </td>
                  <td>
                    {d.maintenanceReqId ? (
                      <Link
                        to={`/landlord/maintenance/${d.maintenanceReqId}`}
                        className="btn btn-outline btn-sm"
                      >
                        View Repair ({d.maintenanceStatus})
                      </Link>
                    ) : locked ? (
                      <span className="field-hint">Locked</span>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        disabled={busy}
                        onClick={() => onConvert(d)}
                      >
                        Convert to Maintenance
                      </button>
                    )}
                  </td>
                  <td>
                    {locked ? (
                      <span className="field-hint">Finalized (Locked)</span>
                    ) : (
                      <div className="action-row">
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          disabled={busy}
                          onClick={() => onEdit(d)}
                        >
                          Edit
                        </button>
                        {!d.maintenanceReqId && (
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            disabled={busy}
                            onClick={() => onDelete(d)}
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </LongSection>
  );
};
