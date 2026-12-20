import axios from "axios";
import type { ProblemDetails, ValidationErrorsMap } from "../types/responses/ProblemDetails";

export interface ParsedApiError {
  status: number | null;
  title: string;
  message: string;
  code?: string;
  traceId?: string;
  fieldErrors: ValidationErrorsMap;
}

export function parseProblemDetails(
  error: unknown,
  fallback = "Something went wrong. Please try again."
): ParsedApiError {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status ?? null;
    const raw = error.response?.data as ProblemDetails | string | undefined;

    if (typeof raw === "string" && raw.trim()) {
      return {
        status,
        title: "Request Error",
        message: raw.trim(),
        fieldErrors: {},
      };
    }

    if (raw && typeof raw === "object") {
      const fieldErrors: ValidationErrorsMap = raw.errors ?? {};
      const firstFieldError = Object.values(fieldErrors).flat().find(Boolean);
      const isGenericValidationDetail =
        !raw.detail ||
        raw.detail.trim().toLowerCase() === "one or more validation errors occurred.";

      const message =
        (isGenericValidationDetail ? firstFieldError : undefined) ||
        raw.detail ||
        raw.message ||
        firstFieldError ||
        raw.title ||
        error.message ||
        fallback;

      return {
        status,
        title: raw.title || "Request Error",
        message,
        code: raw.code,
        traceId: raw.traceId,
        fieldErrors,
      };
    }

    return {
      status,
      title: "Network Error",
      message: error.message || fallback,
      fieldErrors: {},
    };
  }

  if (error instanceof Error && error.message.trim()) {
    return {
      status: null,
      title: "Error",
      message: error.message,
      fieldErrors: {},
    };
  }

  return {
    status: null,
    title: "Error",
    message: fallback,
    fieldErrors: {},
  };
}

export function getErrorMessage(
  error: unknown,
  fallback = "Something went wrong. Please try again."
): string {
  return parseProblemDetails(error, fallback).message;
}

export function getFieldErrors(error: unknown): ValidationErrorsMap {
  return parseProblemDetails(error).fieldErrors;
}
