import { z } from "zod";
import { MAX_NUMERIC_VALUE } from "../constants/validation";
import { getLocalTodayStr, isViewingDateTimeInPastOrNow } from "../utils/validation";

export const viewingScheduleSchema = z
  .object({
    viewingDate: z.string().trim().min(1, "Viewing date is required."),
    viewingTime: z.string().trim().min(1, "Viewing time is required."),
    notes: z.string().trim().max(500, "Notes cannot exceed 500 characters.").optional(),
  })
  .refine((v) => v.viewingDate >= getLocalTodayStr(), {
    message: "Viewing date cannot be in the past.",
    path: ["viewingDate"],
  })
  .refine((v) => !isViewingDateTimeInPastOrNow(v.viewingDate, v.viewingTime), {
    message: "Viewing date and time must be strictly in the future.",
    path: ["viewingTime"],
  });

export const applicationSchema = z.object({
  moveInDate: z
    .string()
    .trim()
    .refine((val) => val === "" || val >= getLocalTodayStr(), {
      message: "Move-in date cannot be in the past.",
    })
    .optional(),
  monthlyRent: z.coerce
    .number({ invalid_type_error: "Proposed rent must be a valid number." })
    .min(1, "Proposed rent must be at least 1 EGP.")
    .max(
      MAX_NUMERIC_VALUE,
      `Proposed rent cannot exceed ${MAX_NUMERIC_VALUE.toLocaleString()} EGP.`
    ),
  notes: z.string().trim().max(500, "Notes cannot exceed 500 characters.").optional(),
});

export const coOccupantSchema = z.object({
  fName: z.string().trim().min(1, "First name is required.").max(50),
  lName: z.string().trim().min(1, "Last name is required.").max(50),
  relationship: z.string().trim().max(50).optional(),
  dateOfBirth: z
    .string()
    .trim()
    .refine(
      (val) => val === "" || (val >= "1900-01-01" && val <= getLocalTodayStr()),
      "Date of birth must be between 1900-01-01 and today."
    )
    .optional(),
});

export const adminLeaseEditSchema = z
  .object({
    startDate: z.string().trim().min(1, "Start date is required."),
    endDate: z.string().trim().min(1, "End date is required."),
    securityDeposit: z.coerce
      .number({ invalid_type_error: "Security deposit must be a valid number." })
      .min(0, "Security deposit cannot be negative.")
      .max(MAX_NUMERIC_VALUE, `Cannot exceed ${MAX_NUMERIC_VALUE.toLocaleString()} EGP.`),
    termsAndConditions: z
      .string()
      .trim()
      .max(1000, "Terms & conditions cannot exceed 1000 characters.")
      .optional(),
  })
  .refine((v) => v.endDate > v.startDate, {
    message: "End date must be after start date.",
    path: ["endDate"],
  })
  .refine((v) => v.endDate >= getLocalTodayStr(), {
    message: "End date cannot be in the past for an ongoing lease.",
    path: ["endDate"],
  });

export type ViewingScheduleValues = z.infer<typeof viewingScheduleSchema>;
export type ApplicationFormValues = z.infer<typeof applicationSchema>;
export type CoOccupantFormValues = z.infer<typeof coOccupantSchema>;
export type AdminLeaseEditValues = z.infer<typeof adminLeaseEditSchema>;
