import { z } from "zod";
import { MAX_NUMERIC_VALUE } from "../constants/validation";

export function createAdjustInvoiceSchema(
  direction: "increase" | "decrease",
  maxDeductible: number
) {
  return z
    .object({
      amount: z.coerce
        .number({ invalid_type_error: "Adjustment amount must be a valid number." })
        .min(0.01, "Adjustment amount must be at least 0.01 EGP.")
        .max(MAX_NUMERIC_VALUE, `Cannot exceed ${MAX_NUMERIC_VALUE.toLocaleString()} EGP.`),
      reason: z
        .string()
        .trim()
        .min(3, "Reason must be at least 3 characters.")
        .max(300, "Reason cannot exceed 300 characters."),
    })
    .refine((data) => direction !== "decrease" || maxDeductible - data.amount >= 0, {
      message: `Cannot deduct more than the remaining unpaid balance (${maxDeductible.toLocaleString()} EGP).`,
      path: ["amount"],
    });
}

export function createPayInvoiceSchema(maxPayable: number) {
  return z.object({
    method: z.enum(["Credit Card", "Debit Card", "Bank Transfer", "Digital Wallet", "Cash"]),
    amountPaid: z.coerce
      .number({ invalid_type_error: "Payment amount must be a valid number." })
      .min(0.01, "Payment amount must be at least 0.01 EGP.")
      .max(
        maxPayable,
        `Payment cannot exceed remaining balance (${maxPayable.toLocaleString()} EGP).`
      ),
  });
}

export const cancelInvoiceSchema = z.object({
  reason: z.string().trim().max(300, "Reason cannot exceed 300 characters.").optional(),
});
