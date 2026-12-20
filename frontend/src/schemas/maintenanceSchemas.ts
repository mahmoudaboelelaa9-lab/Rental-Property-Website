import { z } from "zod";
import { MAX_NUMERIC_VALUE } from "../constants/validation";

export const createMaintenanceSchema = z.object({
  leaseId: z
    .string()
    .trim()
    .min(1, "Please select an active lease contract.")
    .refine((val) => {
      const n = Number(val);
      return Number.isInteger(n) && n > 0;
    }, "Please select a valid active lease contract."),
  description: z
    .string()
    .trim()
    .min(5, "Issue description must be at least 5 characters.")
    .max(500, "Issue description cannot exceed 500 characters."),
});

export const maintenanceEstimateSchema = z.object({
  estimatedCost: z
    .union([
      z.literal(""),
      z.coerce
        .number({ invalid_type_error: "Estimated cost must be a number." })
        .min(0.01, "Estimated cost must be greater than 0.")
        .max(MAX_NUMERIC_VALUE, `Cannot exceed ${MAX_NUMERIC_VALUE.toLocaleString()} EGP.`),
    ])
    .optional(),
  resolutionMethod: z.string().trim().max(200, "Max 200 characters.").optional(),
});

export const resolveExternalSchema = z.object({
  amount: z.coerce
    .number({ invalid_type_error: "Repair cost must be a valid number." })
    .min(0.01, "Repair cost must be greater than 0.")
    .max(MAX_NUMERIC_VALUE, `Repair cost cannot exceed ${MAX_NUMERIC_VALUE.toLocaleString()} EGP.`),
  resolutionMethod: z.string().trim().max(200, "Max 200 characters.").optional(),
  description: z
    .string()
    .trim()
    .min(3, "Expense description must be at least 3 characters.")
    .max(500, "Max 500 characters."),
  markResolved: z.boolean(),
});

export const resolveInternalSchema = z.object({
  serviceOrderId: z.string().trim().min(1, "Please select a Landlord Service Order."),
  resolutionMethod: z.string().trim().max(200, "Max 200 characters.").optional(),
  description: z.string().trim().max(500, "Max 500 characters.").optional(),
  markResolved: z.boolean(),
});
