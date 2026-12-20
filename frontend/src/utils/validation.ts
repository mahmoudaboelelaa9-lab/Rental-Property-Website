import type React from "react";
import {
  MAX_BATHROOMS,
  MAX_NUMERIC_VALUE,
  MAX_OCCUPANTS,
  MAX_ROOMS,
} from "../constants/validation";

export { MAX_BATHROOMS, MAX_NUMERIC_VALUE, MAX_OCCUPANTS, MAX_ROOMS };

export function blockInvalidNumericKeys(
  e: React.KeyboardEvent<HTMLInputElement>,
  allowDecimal = false
): void {
  const blocked = allowDecimal ? ["-", "+", "e", "E"] : ["-", "+", "e", "E", "."];
  if (blocked.includes(e.key)) {
    e.preventDefault();
  }
}

export function validateNumberRange(
  rawValue: string,
  label: string,
  min: number,
  max: number,
  options?: { required?: boolean; integer?: boolean }
): string | null {
  const trimmed = rawValue.trim();
  if (!trimmed) {
    return options?.required ? `${label} is required.` : null;
  }

  const num = Number(trimmed);
  if (!Number.isFinite(num)) {
    return `${label} must be a valid number.`;
  }

  if (options?.integer && !Number.isInteger(num)) {
    return `${label} must be a whole number.`;
  }

  if (num < min || num > max) {
    return `${label} must be between ${min.toLocaleString()} and ${max.toLocaleString()}.`;
  }

  return null;
}

export function getLocalTodayStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getLocalDateOffsetStr(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function getNextMinuteTimeStr(): string {
  const now = new Date();
  const next = new Date(now.getTime() + 60_000);
  if (next.getDate() !== now.getDate()) {
    return "23:59";
  }
  const hh = String(next.getHours()).padStart(2, "0");
  const mm = String(next.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

export function isViewingDateTimeInPastOrNow(viewingDate: string, viewingTime: string): boolean {
  if (!viewingDate || !viewingTime) return false;
  const dateParts = viewingDate.split("-").map(Number);
  const timeParts = viewingTime.split(":").map(Number);
  if (dateParts.length !== 3 || timeParts.length < 2) return false;

  const [year, month, day] = dateParts;
  const [hour, minute] = timeParts;
  if ([year, month, day, hour, minute].some((n) => Number.isNaN(n))) return false;

  const scheduled = new Date(year, month - 1, day, hour, minute, 0, 0);
  return scheduled.getTime() <= Date.now();
}
