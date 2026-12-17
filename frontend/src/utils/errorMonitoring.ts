import { ENV } from "../constants/env";

const SENSITIVE_KEYS = new Set([
  "password",
  "currentpassword",
  "newpassword",
  "confirmpassword",
  "token",
  "authorization",
  "cookie",
  "otp",
  "otpcode",
  "secret",
  "email",
  "phone",
]);

function sanitizeValue(value: unknown, depth = 0): unknown {
  if (depth > 3 || value == null) return value;
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.slice(0, 10).map((item) => sanitizeValue(item, depth + 1));
  }
  if (typeof value === "object") {
    const clean: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEYS.has(key.toLowerCase())) {
        clean[key] = "[REDACTED]";
      } else {
        clean[key] = sanitizeValue(val, depth + 1);
      }
    }
    return clean;
  }
  return String(value);
}

export interface MonitoringBreadcrumb {
  category: string;
  message: string;
  context?: Record<string, unknown>;
  timestamp: string;
}

const recentEvents: MonitoringBreadcrumb[] = [];

/**
 * Centralized production error monitoring adapter (Sentry-compatible interface).
 * Strips PII/auth fields before recording or dispatching events.
 */
export const errorMonitoring = {
  captureException(error: unknown, context?: Record<string, unknown>): void {
    const safeContext = context ? (sanitizeValue(context) as Record<string, unknown>) : undefined;
    const message = error instanceof Error ? error.message : String(error);

    recentEvents.push({
      category: "exception",
      message,
      context: safeContext,
      timestamp: new Date().toISOString(),
    });
    if (recentEvents.length > 50) {
      recentEvents.shift();
    }

    // Hook point for Sentry SDK when VITE_SENTRY_DSN is configured in production builds
    if (ENV.SENTRY_DSN && typeof window !== "undefined") {
      const sentryGlobal = (
        window as Window & {
          Sentry?: { captureException?: (err: unknown, ctx?: Record<string, unknown>) => void };
        }
      ).Sentry;
      sentryGlobal?.captureException?.(error, { extra: safeContext });
    }
  },

  captureMessage(message: string, context?: Record<string, unknown>): void {
    const safeContext = context ? (sanitizeValue(context) as Record<string, unknown>) : undefined;

    recentEvents.push({
      category: "message",
      message,
      context: safeContext,
      timestamp: new Date().toISOString(),
    });
    if (recentEvents.length > 50) {
      recentEvents.shift();
    }

    if (ENV.SENTRY_DSN && typeof window !== "undefined") {
      const sentryGlobal = (
        window as Window & {
          Sentry?: { captureMessage?: (msg: string, ctx?: Record<string, unknown>) => void };
        }
      ).Sentry;
      sentryGlobal?.captureMessage?.(message, { extra: safeContext });
    }
  },

  getRecentEvents(): readonly MonitoringBreadcrumb[] {
    return recentEvents;
  },
};
