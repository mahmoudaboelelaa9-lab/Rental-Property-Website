import { z } from "zod";
import { MAX_NUMERIC_VALUE } from "../constants/validation";
import { getLocalDateOffsetStr } from "../utils/validation";

export const createInspectionSchema = z.object({
  leaseId: z.string().trim().min(1, "Please select a lease contract."),
  inspectionDate: z
    .string()
    .trim()
    .min(1, "Inspection date is required.")
    .refine(
      (val) => val >= "2000-01-01" && val <= getLocalDateOffsetStr(7),
      "Inspection date must be between 2000-01-01 and 7 days from today."
    ),
  description: z.string().trim().max(500, "Notes cannot exceed 500 characters.").optional(),
});

export const damageRecordSchema = z.object({
  description: z
    .string()
    .trim()
    .min(3, "Damage description must be at least 3 characters.")
    .max(300, "Damage description cannot exceed 300 characters."),
  cost: z.coerce
    .number({ invalid_type_error: "Damage cost must be a valid number." })
    .min(0.01, "Damage cost must be greater than 0.")
    .max(MAX_NUMERIC_VALUE, `Damage cost cannot exceed ${MAX_NUMERIC_VALUE.toLocaleString()} EGP.`),
});

export const finalizeSettlementSchema = z.object({
  dueDays: z.coerce
    .number({ invalid_type_error: "Due days must be a whole number." })
    .int("Due days must be a whole number.")
    .min(0, "Due days cannot be negative.")
    .max(90, "Due days cannot exceed 90."),
});
