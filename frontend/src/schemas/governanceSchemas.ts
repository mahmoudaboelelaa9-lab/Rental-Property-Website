import { z } from "zod";
import { MAX_NUMERIC_VALUE } from "../constants/validation";

export const fileComplaintSchema = z.object({
  leaseId: z.string().trim().min(1, "Please select a lease contract."),
  description: z
    .string()
    .trim()
    .min(5, "Complaint description must be at least 5 characters.")
    .max(500, "Complaint description cannot exceed 500 characters."),
});

export const issuePenaltySchema = z.object({
  amount: z.coerce
    .number({ invalid_type_error: "Penalty amount must be a valid number." })
    .min(0.01, "Penalty amount must be at least 0.01 EGP.")
    .max(MAX_NUMERIC_VALUE, `Cannot exceed ${MAX_NUMERIC_VALUE.toLocaleString()} EGP.`),
  reason: z
    .string()
    .trim()
    .min(3, "Reason must be at least 3 characters.")
    .max(300, "Reason cannot exceed 300 characters."),
  dueDays: z.coerce
    .number({ invalid_type_error: "Due days must be a whole number." })
    .int("Due days must be a whole number.")
    .min(0, "Due days cannot be negative.")
    .max(365, "Due days cannot exceed 365."),
});

export const issueBanSchema = z
  .object({
    isPermanentBan: z.boolean(),
    banEndAt: z.string().trim().optional(),
    complaintId: z.string().trim().optional(),
    reason: z
      .string()
      .trim()
      .min(3, "Ban reason must be at least 3 characters.")
      .max(300, "Ban reason cannot exceed 300 characters."),
  })
  .refine(
    (data) => {
      if (data.isPermanentBan) return true;
      if (!data.banEndAt) return false;
      const parsed = new Date(data.banEndAt);
      return !Number.isNaN(parsed.getTime()) && parsed.getTime() > Date.now();
    },
    {
      message: "Temporary ban expiration must be a valid future date and time.",
      path: ["banEndAt"],
    }
  );
