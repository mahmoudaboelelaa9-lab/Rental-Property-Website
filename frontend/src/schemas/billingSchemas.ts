import { z } from "zod";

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
