import React, { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Link } from "react-router-dom";
import { ConfirmModal } from "../../../../components/modal/ConfirmModal";
import { LongSection } from "../../../../components/section/LongSection";
import { MAX_NUMERIC_VALUE } from "../../../../constants/validation";
import {
  resolveExternalSchema,
  resolveInternalSchema,
} from "../../../../schemas/maintenanceSchemas";
import type {
  LinkableServiceOrderOption,
  MaintenanceRequestDetail,
} from "../../../../types/dtos/MaintenanceDtos";
import { formatCurrency, formatDate } from "../../../../utils/Formatter";
import { blockInvalidNumericKeys } from "../../../../utils/validation";
import styles from "../LandlordMaintenanceDetailPage.module.css";

interface ExternalResolveValues {
  amount: number;
  resolutionMethod?: string;
  description: string;
  markResolved: boolean;
}

interface InternalResolveValues {
  serviceOrderId: string;
  resolutionMethod?: string;
  description?: string;
  markResolved: boolean;
}

export type PendingResolveSubmission =
  | {
      kind: "external";
      amount: number;
      description: string;
      resolutionMethod: string | null;
      markResolved: boolean;
    }
  | {
      kind: "internal";
      serviceOrderId: number;
      description: string | null;
      resolutionMethod: string | null;
      markResolved: boolean;
    };

interface MaintenanceResolutionPanelProps {
  request: MaintenanceRequestDetail;
  serviceOrders: readonly LinkableServiceOrderOption[];
  busy: boolean;
  onResolve: (submission: PendingResolveSubmission) => Promise<void>;
}

export const MaintenanceResolutionPanel: React.FC<MaintenanceResolutionPanelProps> = ({
  request,
  serviceOrders,
  busy,
  onResolve,
}) => {
  const [resolveTab, setResolveTab] = useState<"external" | "internal">(
    request.serviceOrderId ? "internal" : "external"
  );
  const [pendingSubmission, setPendingSubmission] = useState<PendingResolveSubmission | null>(null);

  const extForm = useForm<ExternalResolveValues>({
    resolver: zodResolver(resolveExternalSchema),
    defaultValues: {
      amount: request.actualCost != null ? request.actualCost : (undefined as unknown as number),
      resolutionMethod: "External Contractor",
      description: `Maintenance repair: ${request.description}`.slice(0, 500),
      markResolved: true,
    },
  });

  const intForm = useForm<InternalResolveValues>({
    resolver: zodResolver(resolveInternalSchema),
    defaultValues: {
      serviceOrderId: request.serviceOrderId ? String(request.serviceOrderId) : "",
      resolutionMethod: "Internal Service Order",
      description: "",
      markResolved: true,
    },
  });

  const handleConfirm = async () => {
    if (!pendingSubmission) return;
    await onResolve(pendingSubmission);
    setPendingSubmission(null);
  };

  const selectedOrder =
    pendingSubmission?.kind === "internal"
      ? serviceOrders.find((o) => o.orderId === pendingSubmission.serviceOrderId)
      : undefined;

  return (
    <>
      <LongSection
        title="2. Resolve & Record Cost to Landlord Expenses"
        subtitle="Invokes sp_Maintenance_RecordCost atomically to update Maintenance_Request and Expenses"
      >
        <div className={styles.modeTabs} role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={resolveTab === "external"}
            className={`tab-btn${resolveTab === "external" ? " active" : ""}`}
            onClick={() => setResolveTab("external")}
          >
            External Contractor
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={resolveTab === "internal"}
            className={`tab-btn${resolveTab === "internal" ? " active" : ""}`}
            onClick={() => setResolveTab("internal")}
          >
            Internal Service Order
          </button>
        </div>

        {resolveTab === "external" ? (
          <form
            onSubmit={extForm.handleSubmit((vals) =>
              setPendingSubmission({
                kind: "external",
                amount: vals.amount,
                description: vals.description.trim(),
                resolutionMethod: vals.resolutionMethod?.trim() || null,
                markResolved: vals.markResolved,
              })
            )}
            className={styles.formGrid}
            noValidate
          >
            <div className={styles.twoCols}>
              <label htmlFor="maint-ext-amount">
                Final Repair Cost (EGP) *
                <input
                  id="maint-ext-amount"
                  type="number"
                  min={0.01}
                  max={MAX_NUMERIC_VALUE}
                  step="0.01"
                  placeholder="e.g., 750"
                  onKeyDown={(e) => blockInvalidNumericKeys(e, true)}
                  aria-invalid={Boolean(extForm.formState.errors.amount)}
                  {...extForm.register("amount")}
                />
                {extForm.formState.errors.amount && (
                  <span className="field-error" role="alert">
                    {extForm.formState.errors.amount.message}
                  </span>
                )}
              </label>
              <label htmlFor="maint-ext-method">
                Resolution Method
                <input
                  id="maint-ext-method"
                  maxLength={200}
                  placeholder="e.g., External Plumber"
                  {...extForm.register("resolutionMethod")}
                />
              </label>
            </div>
            <label htmlFor="maint-ext-desc">
              Expense Description *
              <textarea
                id="maint-ext-desc"
                rows={3}
                maxLength={500}
                aria-invalid={Boolean(extForm.formState.errors.description)}
                {...extForm.register("description")}
              />
              {extForm.formState.errors.description && (
                <span className="field-error" role="alert">
                  {extForm.formState.errors.description.message}
                </span>
              )}
            </label>
            <label className="checkbox-item">
              <input type="checkbox" {...extForm.register("markResolved")} />
              <span>Mark maintenance request as Resolved</span>
            </label>
            <div>
              <button type="submit" className="btn btn-success" disabled={busy}>
                Record Cost & Resolve
              </button>
            </div>
          </form>
        ) : (
          <form
            onSubmit={intForm.handleSubmit((vals) =>
              setPendingSubmission({
                kind: "internal",
                serviceOrderId: Number(vals.serviceOrderId),
                description: vals.description?.trim() || null,
                resolutionMethod: vals.resolutionMethod?.trim() || null,
                markResolved: vals.markResolved,
              })
            )}
            className={styles.formGrid}
            noValidate
          >
            <label htmlFor="maint-int-order">
              Select Landlord Service Order *
              <select
                id="maint-int-order"
                aria-invalid={Boolean(intForm.formState.errors.serviceOrderId)}
                {...intForm.register("serviceOrderId")}
              >
                <option value="">Choose a Service Order...</option>
                {serviceOrders.map((o) => (
                  <option key={o.orderId} value={o.orderId}>
                    {formatDate(o.orderDate)} — {o.packageSummary} ({formatCurrency(o.totalAmount)})
                    [{o.status}]
                  </option>
                ))}
              </select>
              <span className="field-hint">
                Need to place a new order first?{" "}
                <Link to="/landlord/marketplace">Open Service Marketplace</Link>.
              </span>
              {intForm.formState.errors.serviceOrderId && (
                <span className="field-error" role="alert">
                  {intForm.formState.errors.serviceOrderId.message}
                </span>
              )}
            </label>

            <label htmlFor="maint-int-method">
              Resolution Method
              <input
                id="maint-int-method"
                maxLength={200}
                {...intForm.register("resolutionMethod")}
              />
            </label>

            <label htmlFor="maint-int-desc">
              Expense Note (Optional)
              <textarea
                id="maint-int-desc"
                rows={2}
                maxLength={500}
                placeholder="Optional custom description for the recorded Service Order expense..."
                {...intForm.register("description")}
              />
            </label>

            <label className="checkbox-item">
              <input type="checkbox" {...intForm.register("markResolved")} />
              <span>Mark maintenance request as Resolved</span>
            </label>

            <div>
              <button type="submit" className="btn btn-success" disabled={busy}>
                Record Cost & Resolve
              </button>
            </div>
          </form>
        )}
      </LongSection>

      <ConfirmModal
        open={Boolean(pendingSubmission)}
        title="Record Maintenance Cost to Landlord Expenses?"
        message={
          pendingSubmission?.kind === "internal"
            ? `Link selected service order (${selectedOrder ? formatCurrency(selectedOrder.totalAmount) : "0 EGP"}) to this request and record it under your Landlord Expenses?`
            : pendingSubmission?.kind === "external"
              ? `Record ${formatCurrency(pendingSubmission.amount)} as a Landlord Maintenance expense?`
              : ""
        }
        confirmLabel="Confirm & Record Expense"
        variant="success"
        busy={busy}
        onCancel={() => setPendingSubmission(null)}
        onConfirm={() => void handleConfirm()}
      />
    </>
  );
};
