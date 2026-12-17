import { z } from "zod";
import {
  GMAIL_REGEX,
  MIN_PASSWORD_LENGTH,
  MIN_USERNAME_LENGTH,
  OTP_REGEX,
} from "../constants/validation";

export const loginSchema = z.object({
  identifier: z.string().trim().min(1, "Email or username is required."),
  password: z.string().min(1, "Password is required."),
});

export const registerSchema = z.object({
  role: z.enum(["Tenant", "Landlord"]),
  fName: z.string().trim().min(1, "First name is required.").max(50, "Max 50 characters."),
  lName: z.string().trim().min(1, "Last name is required.").max(50, "Max 50 characters."),
  userName: z
    .string()
    .trim()
    .min(MIN_USERNAME_LENGTH, `Username must be at least ${MIN_USERNAME_LENGTH} characters.`)
    .max(50, "Max 50 characters."),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .regex(GMAIL_REGEX, "Please enter a valid Gmail address ending with @gmail.com."),
  password: z
    .string()
    .min(MIN_PASSWORD_LENGTH, `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`)
    .max(100, "Max 100 characters."),
  phone: z.string().trim().max(20, "Max 20 characters.").optional(),
  dateOfBirth: z.string().trim().optional(),
});

export const otpVerifySchema = z.object({
  otpCode: z
    .string()
    .trim()
    .regex(OTP_REGEX, "Please enter the 6-digit numeric code sent to your Gmail."),
});

export type LoginFormValues = z.infer<typeof loginSchema>;
export type RegisterFormValues = z.infer<typeof registerSchema>;
export type OtpVerifyFormValues = z.infer<typeof otpVerifySchema>;
