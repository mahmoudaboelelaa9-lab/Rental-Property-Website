import { z } from "zod";
import { MIN_PASSWORD_LENGTH, MIN_USERNAME_LENGTH } from "../constants/validation";
import { getLocalTodayStr } from "../utils/validation";

const optionalDobSchema = z
  .string()
  .trim()
  .refine(
    (val) => val === "" || (val >= "1900-01-01" && val <= getLocalTodayStr()),
    "Date of birth must be between 1900-01-01 and today."
  )
  .optional();

/**
 * Note: userName is strictly immutable after registration and intentionally excluded here.
 */
export const updateProfileSchema = z.object({
  fName: z.string().trim().min(1, "First name is required.").max(50, "Max 50 characters."),
  lName: z.string().trim().min(1, "Last name is required.").max(50, "Max 50 characters."),
  phone: z.string().trim().max(20, "Max 20 characters.").optional(),
  dateOfBirth: optionalDobSchema,
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required."),
    newPassword: z
      .string()
      .min(MIN_PASSWORD_LENGTH, `New password must be at least ${MIN_PASSWORD_LENGTH} characters.`)
      .max(100, "Max 100 characters."),
    confirmPassword: z.string().min(1, "Please confirm your new password."),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "New password and confirmation do not match.",
    path: ["confirmPassword"],
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    message: "New password must be different from your current password.",
    path: ["newPassword"],
  });

export const createAdminSchema = z.object({
  fName: z.string().trim().min(1, "First name is required.").max(50, "Max 50 characters."),
  lName: z.string().trim().min(1, "Last name is required.").max(50, "Max 50 characters."),
  userName: z
    .string()
    .trim()
    .min(MIN_USERNAME_LENGTH, `Username must be at least ${MIN_USERNAME_LENGTH} characters.`)
    .max(50, "Max 50 characters."),
  email: z.string().trim().email("Enter a valid email address.").max(100, "Max 100 characters."),
  password: z
    .string()
    .min(MIN_PASSWORD_LENGTH, `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`)
    .max(100, "Max 100 characters."),
  phone: z.string().trim().max(20, "Max 20 characters.").optional(),
  dateOfBirth: optionalDobSchema,
});

export type UpdateProfileFormValues = z.infer<typeof updateProfileSchema>;
export type ChangePasswordFormValues = z.infer<typeof changePasswordSchema>;
export type CreateAdminFormValues = z.infer<typeof createAdminSchema>;
