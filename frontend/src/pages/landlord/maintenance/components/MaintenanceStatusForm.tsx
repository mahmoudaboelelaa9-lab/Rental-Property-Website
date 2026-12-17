import React from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { LongSection } from "../../../../components/section/LongSection";
import { InlineSpinner } from "../../../../components/skeleton";
import { MAX_NUMERIC_VALUE } from "../../../../constants/validation";
import { maintenanceEstimateSchema } from "../../../../schemas/maintenanceSchemas";
import type { MaintenanceRequestDetail } from "../../../../types/dtos/MaintenanceDtos";
import { blockInvalidNumericKeys } from "../../../../utils/validation";
import styles from "../LandlordMaintenanceDetailPage.module.css";

interface EstimateValues {
  estimatedCost?: "" | number;
  resolutionMethod?: string;
}

interface MaintenanceStatusFormProps {
  request: MaintenanceRequestDetail;
  busy: boolean;
  onSave: (payload: {
    estimatedCost: number | null;
    resolutionMethod: string | null;
  }) => Promise<void>;
}

export const MaintenanceStatusForm: React.FC<MaintenanceStatusFormProps> = ({
  request,
  busy,
  onSave,
}) => {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<EstimateValues>({
    resolver: zodResolver(maintenanceEstimateSchema),
    defaultValues: {
      estimatedCost: request.estimatedCost != null ? request.estimatedCost : "",
      resolutionMethod: request.resolutionMethod || "",
    },
  });

  const onSubmit = async (values: EstimateValues) => {
    const numericCost =
      values.estimatedCost === "" || values.estimatedCost === undefined
        ? null
        : Number(values.estimatedCost);
    await onSave({
      estimatedCost: numericCost,
      resolutionMethod: values.resolutionMethod?.trim() || null,
    });
  };

  return (
    <LongSection
      title={request.status === "Open" ? "1. Start Work & Estimate" : "Update Estimate"}
      subtitle="Optionally set an estimated cost before resolving"
    >
      <form onSubmit={handleSubmit(onSubmit)} className={styles.formGrid} noValidate>
        <div className={styles.twoCols}>
          <label htmlFor="maint-est-cost">
            Estimated Cost (EGP)
            <input
              id="maint-est-cost"
              type="number"
              min={0.01}
              max={MAX_NUMERIC_VALUE}
              step="0.01"
              placeholder="e.g., 500"
              onKeyDown={(e) => blockInvalidNumericKeys(e, true)}
              aria-invalid={Boolean(errors.estimatedCost)}
              {...register("estimatedCost")}
            />
            {errors.estimatedCost && (
              <span className="field-error" role="alert">
                {errors.estimatedCost.message}
              </span>
            )}
          </label>
          <label htmlFor="maint-est-method">
            Planned Method / Notes
            <input
              id="maint-est-method"
              maxLength={200}
              placeholder="e.g., Plumber inspection scheduled"
              aria-invalid={Boolean(errors.resolutionMethod)}
              {...register("resolutionMethod")}
            />
            {errors.resolutionMethod && (
              <span className="field-error" role="alert">
                {errors.resolutionMethod.message}
              </span>
            )}
          </label>
        </div>
        <div>
          <button type="submit" className="btn btn-outline" disabled={busy || isSubmitting}>
            {isSubmitting && <InlineSpinner />}
            {request.status === "Open" ? "Start Work (In Progress)" : "Save Estimate"}
          </button>
        </div>
      </form>
    </LongSection>
  );
};
