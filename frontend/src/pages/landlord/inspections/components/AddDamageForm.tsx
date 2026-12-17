import React from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { LongSection } from "../../../../components/section/LongSection";
import { InlineSpinner } from "../../../../components/skeleton";
import { MAX_NUMERIC_VALUE } from "../../../../constants/validation";
import { damageRecordSchema } from "../../../../schemas/inspectionSchemas";
import type { DamageRecord } from "../../../../types/dtos/InspectionDtos";
import { blockInvalidNumericKeys } from "../../../../utils/validation";
import styles from "../LandlordInspectionDetailPage.module.css";

interface DamageFormValues {
  description: string;
  cost: number;
}

interface AddDamageFormProps {
  editingDamage: DamageRecord | null;
  busy: boolean;
  onSave: (payload: { description: string; cost: number }) => Promise<void>;
  onCancelEdit: () => void;
}

export const AddDamageForm: React.FC<AddDamageFormProps> = ({
  editingDamage,
  busy,
  onSave,
  onCancelEdit,
}) => {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<DamageFormValues>({
    resolver: zodResolver(damageRecordSchema),
    defaultValues: {
      description: editingDamage?.description ?? "",
      cost: editingDamage?.cost ?? (undefined as unknown as number),
    },
  });

  const onSubmit = async (values: DamageFormValues) => {
    await onSave({ description: values.description.trim(), cost: values.cost });
    if (!editingDamage) {
      reset({ description: "", cost: undefined as unknown as number });
    }
  };

  return (
    <LongSection
      title={editingDamage ? "Edit Damage Item" : "Add Damage Item"}
      subtitle="Itemized deductions compared against the lease security deposit"
    >
      <form onSubmit={handleSubmit(onSubmit)} className={styles.formRow} noValidate>
        <label htmlFor="damage-description-input">
          Damage Description *
          <input
            id="damage-description-input"
            maxLength={300}
            placeholder="e.g., Cracked living room window glass"
            aria-invalid={Boolean(errors.description)}
            {...register("description")}
          />
          {errors.description && (
            <span className="field-error" role="alert">
              {errors.description.message}
            </span>
          )}
        </label>

        <label htmlFor="damage-cost-input">
          Repair / Replacement Cost (EGP) *
          <input
            id="damage-cost-input"
            type="number"
            min={0.01}
            max={MAX_NUMERIC_VALUE}
            step="0.01"
            placeholder="e.g., 1200"
            onKeyDown={(e) => blockInvalidNumericKeys(e, true)}
            aria-invalid={Boolean(errors.cost)}
            {...register("cost")}
          />
          {errors.cost && (
            <span className="field-error" role="alert">
              {errors.cost.message}
            </span>
          )}
        </label>

        <div className="action-row">
          <button type="submit" className="btn btn-primary" disabled={busy || isSubmitting}>
            {isSubmitting && <InlineSpinner />}
            {editingDamage ? "Update Item" : "+ Add Damage"}
          </button>
          {editingDamage && (
            <button type="button" className="btn btn-outline" onClick={onCancelEdit}>
              Cancel
            </button>
          )}
        </div>
      </form>
    </LongSection>
  );
};
