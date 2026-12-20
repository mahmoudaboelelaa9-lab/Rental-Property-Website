import { z } from "zod";
import { MAX_NUMERIC_VALUE } from "../constants/validation";
import type { PenaltyInvoiceAction } from "../types/dtos/GovernanceDtos";

export const fileComplaintSchema = z.object({
  leaseId: z.string().trim().min(1, "Please select a lease contract."),
  description: z
    .string()
    .trim()
    .min(5, "Complaint description must be at least 5 characters.")
    .max(500, "Complaint description cannot exceed 500 characters."),
});

export const issuePenaltyFormSchema = z.object({
  recipientUserId: z
    .string()
    .trim()
    .refine(
      (v) => /^\d+$/.test(v) && Number(v) > 0,
      "Please select a Tenant or Landlord recipient."
    ),
  complaintId: z.string().trim().optional(),
  reason: z
    .string()
    .trim()
    .min(3, "Reason / description must be at least 3 characters.")
    .max(300, "Reason / description cannot exceed 300 characters."),
});

export const issuePenaltyReasonSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(3, "Reason / description must be at least 3 characters.")
    .max(300, "Reason / description cannot exceed 300 characters."),
});

export const issuePenaltySchema = z.object({
  amount: z.coerce
    .number({ invalid_type_error: "Penalty amount must be a valid number." })
    .min(0, "Penalty amount cannot be negative.")
    .max(MAX_NUMERIC_VALUE, `Cannot exceed ${MAX_NUMERIC_VALUE.toLocaleString()} EGP.`),
  reason: z
    .string()
    .trim()
    .min(3, "Reason / description must be at least 3 characters.")
    .max(300, "Reason / description cannot exceed 300 characters."),
});

export interface PenaltySubmissionValidationInput {
  isComplaintLinked: boolean;
  complaintFiledBy?: "Tenant" | "Landlord" | null;
  targetRole?: "Tenant" | "Landlord" | null;
  hasFinancialAction: boolean;
  invoiceAction: PenaltyInvoiceAction;
  amount: number | null;
  targetInvoiceId?: number | null;
  selectedInvoiceBalanceDue?: number | null;
  newInvoiceDueDate?: string | null;
  todayIso: string;
}

export function validatePenaltySubmission(
  input: PenaltySubmissionValidationInput
): string | null {
  if (!input.hasFinancialAction) {
    if (input.invoiceAction !== "None") {
      return "A 'Penalty Only' record cannot include a financial or invoice action.";
    }
    if (input.amount != null && input.amount !== 0) {
      return "A non-financial 'Penalty Only' record must have amount = 0.";
    }
    return null;
  }

  // Financial action enabled -> single unified positive amount required
  if (input.amount == null || !Number.isFinite(input.amount) || input.amount < 0.01) {
    return "Amount must be greater than 0 EGP.";
  }
  if (input.amount > MAX_NUMERIC_VALUE) {
    return `Amount cannot exceed ${MAX_NUMERIC_VALUE.toLocaleString()} EGP.`;
  }

  if (!input.isComplaintLinked) {
    if (input.invoiceAction !== "None") {
      return "Complaint financial actions are only allowed on complaint-linked penalties.";
    }
    return null;
  }

  if (input.targetRole === "Landlord") {
    if (input.invoiceAction === "AddTenantInvoice") {
      return "Adding a new tenant invoice is only allowed when penalizing a Tenant.";
    }
    if (input.invoiceAction === "DecreaseTenantInvoice") {
      if (!input.targetInvoiceId || input.targetInvoiceId <= 0) {
        return "Please select an unpaid tenant invoice to decrease.";
      }
      if (
        input.selectedInvoiceBalanceDue == null ||
        !Number.isFinite(input.selectedInvoiceBalanceDue) ||
        input.selectedInvoiceBalanceDue <= 0
      ) {
        return "Selected invoice has no remaining unpaid balance.";
      }
      if (input.amount > input.selectedInvoiceBalanceDue) {
        return `Cannot decrease more than the remaining unpaid balance (${input.selectedInvoiceBalanceDue.toLocaleString()} EGP).`;
      }
      return null;
    }
    if (input.invoiceAction === "LandlordExpense") {
      return null;
    }
    return "Please select either 'Decrease Tenant Invoice' or 'Add Charge on Landlord'.";
  }

  if (input.targetRole === "Tenant") {
    if (input.invoiceAction !== "AddTenantInvoice") {
      return "Only 'Add New Invoice to Tenant' is allowed when penalizing a Tenant with a financial action.";
    }
    if (input.newInvoiceDueDate) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(input.newInvoiceDueDate)) {
        return "Due date must be a valid date.";
      }
      if (input.newInvoiceDueDate < input.todayIso) {
        return "New invoice due date cannot be earlier than today.";
      }
    }
    return null;
  }

  if (!input.complaintFiledBy) {
    return "Please select a linked complaint.";
  }

  // Case 1: Complaint filed by Tenant (accused = Landlord)
  if (input.complaintFiledBy === "Tenant") {
    if (input.invoiceAction === "AddTenantInvoice") {
      return "Adding a new tenant invoice is only allowed when the complaint was filed by a Landlord against a Tenant.";
    }
    if (input.invoiceAction === "DecreaseTenantInvoice") {
      if (!input.targetInvoiceId || input.targetInvoiceId <= 0) {
        return "Please select an unpaid tenant invoice to decrease.";
      }
      if (
        input.selectedInvoiceBalanceDue == null ||
        !Number.isFinite(input.selectedInvoiceBalanceDue) ||
        input.selectedInvoiceBalanceDue <= 0
      ) {
        return "Selected invoice has no remaining unpaid balance.";
      }
      if (input.amount > input.selectedInvoiceBalanceDue) {
        return `Cannot decrease more than the remaining unpaid balance (${input.selectedInvoiceBalanceDue.toLocaleString()} EGP).`;
      }
      return null;
    }
    if (input.invoiceAction === "LandlordExpense") {
      return null;
    }
    return "Please select either 'Decrease Tenant Invoice' or 'Add Charge on Landlord'.";
  }

  // Case 2: Complaint filed by Landlord (accused = Tenant)
  if (input.invoiceAction !== "AddTenantInvoice") {
    return "Only 'Add New Invoice to Tenant' is allowed when penalizing a Tenant with a financial action.";
  }
  if (input.newInvoiceDueDate) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.newInvoiceDueDate)) {
      return "Due date must be a valid date.";
    }
    if (input.newInvoiceDueDate < input.todayIso) {
      return "New invoice due date cannot be earlier than today.";
    }
  }
  return null;
}

const issueBanBaseSchema = z.object({
  isPermanentBan: z.boolean(),
  banEndAt: z.string().trim().optional(),
  complaintId: z.string().trim().optional(),
  reason: z
    .string()
    .trim()
    .min(3, "Ban reason must be at least 3 characters.")
    .max(300, "Ban reason cannot exceed 300 characters."),
});

const temporaryBanEndRefine = (data: { isPermanentBan: boolean; banEndAt?: string }) => {
  if (data.isPermanentBan) return true;
  if (!data.banEndAt) return false;
  const parsed = new Date(data.banEndAt);
  return !Number.isNaN(parsed.getTime()) && parsed.getTime() > Date.now();
};

export const issueBanSchema = issueBanBaseSchema.refine(temporaryBanEndRefine, {
  message: "Temporary ban expiration must be a valid future date and time.",
  path: ["banEndAt"],
});

export const issueBanFormSchema = issueBanBaseSchema
  .extend({
    userId: z
      .string()
      .trim()
      .refine((v) => /^\d+$/.test(v) && Number(v) > 0, "Please select a valid user account to ban."),
  })
  .refine(temporaryBanEndRefine, {
    message: "Temporary ban expiration must be a valid future date and time.",
    path: ["banEndAt"],
  });
