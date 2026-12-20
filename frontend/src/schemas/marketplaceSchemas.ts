import { z } from "zod";
import { MAX_NUMERIC_VALUE } from "../constants/validation";
import { getLocalDateOffsetStr } from "../utils/validation";

export const servicePackageSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "Package title must be at least 2 characters.")
    .max(120, "Package title cannot exceed 120 characters."),
  serviceCategory: z.string().trim().min(2, "Category is required.").max(80),
  estimatedTime: z
    .string()
    .trim()
    .max(50, "Estimated time cannot exceed 50 characters.")
    .optional(),
  description: z.string().trim().max(500, "Description cannot exceed 500 characters.").optional(),
  price: z.coerce
    .number({ invalid_type_error: "Price must be a valid number." })
    .min(0.01, "Price must be greater than 0.")
    .max(MAX_NUMERIC_VALUE, `Price cannot exceed ${MAX_NUMERIC_VALUE.toLocaleString()} EGP.`),
  isActive: z.boolean(),
});

export const expenseFormSchema = z.object({
  amount: z.coerce
    .number({ invalid_type_error: "Amount must be a valid number." })
    .min(0.01, "Amount must be at least 0.01 EGP.")
    .max(MAX_NUMERIC_VALUE, `Amount cannot exceed ${MAX_NUMERIC_VALUE.toLocaleString()} EGP.`),
  expenseDate: z
    .string()
    .trim()
    .min(1, "Expense date is required.")
    .refine(
      (val) => val >= "2000-01-01" && val <= getLocalDateOffsetStr(1),
      "Expense date must be between 2000-01-01 and tomorrow."
    ),
  description: z
    .string()
    .trim()
    .min(3, "Description must be at least 3 characters.")
    .max(500, "Description cannot exceed 500 characters."),
});

export type ServicePackageFormValues = z.infer<typeof servicePackageSchema>;
export type ExpenseFormValues = z.infer<typeof expenseFormSchema>;
