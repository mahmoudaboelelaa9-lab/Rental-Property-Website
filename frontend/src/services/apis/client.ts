import axios from "axios";
import { ENV } from "../../constants/env";
import { errorMonitoring } from "../../utils/errorMonitoring";

export interface BanErrorPayload {
  code: "USER_BANNED_PERMANENT" | "USER_BANNED_TEMPORARY";
  message: string;
  reason?: string | null;
  isPermanent?: boolean;
  banEndAt?: string | null;
}

export const BAN_STORAGE_KEY = "sakan_ban_notice";
export const BAN_NOTICE_EVENT = "sakan:ban-notice";
export const AUTH_EXPIRED_EVENT = "sakan:auth-expired";

let isHandlingUnauthorized = false;

export const apiClient = axios.create({
  baseURL: ENV.API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (axios.isAxiosError(error)) {
      const status = error.response?.status;
      const data = error.response?.data as Partial<BanErrorPayload> | undefined;

      if (
        status === 403 &&
        (data?.code === "USER_BANNED_PERMANENT" || data?.code === "USER_BANNED_TEMPORARY")
      ) {
        const payload: BanErrorPayload = {
          code: data.code,
          message: data.message || "Your account is restricted.",
          reason: data.reason ?? null,
          isPermanent: data.isPermanent,
          banEndAt: data.banEndAt ?? null,
        };
        sessionStorage.setItem(BAN_STORAGE_KEY, JSON.stringify(payload));
        window.dispatchEvent(
          new CustomEvent<BanErrorPayload>(BAN_NOTICE_EVENT, { detail: payload })
        );
        if (
          !window.location.pathname.includes("/login") &&
          !window.location.pathname.includes("/banned")
        ) {
          localStorage.removeItem("token");
          localStorage.removeItem("user");
          window.location.href = "/banned";
        }
        return Promise.reject(error);
      }

      if (status === 401 && !window.location.pathname.includes("/login")) {
        if (!isHandlingUnauthorized) {
          isHandlingUnauthorized = true;
          localStorage.removeItem("token");
          localStorage.removeItem("user");
          window.dispatchEvent(new CustomEvent(AUTH_EXPIRED_EVENT));
          window.location.href = "/login";
          window.setTimeout(() => {
            isHandlingUnauthorized = false;
          }, 1500);
        }
        return Promise.reject(error);
      }

      if (!axios.isCancel(error) && (!status || status >= 500)) {
        errorMonitoring.captureException(error, {
          url: error.config?.url,
          method: error.config?.method,
          status: status ?? "network_error",
        });
      }
    }

    return Promise.reject(error);
  }
);

export function extractBanError(err: unknown): BanErrorPayload | null {
  if (!axios.isAxiosError(err)) return null;
  const data = err.response?.data as Partial<BanErrorPayload> | undefined;
  if (
    err.response?.status === 403 &&
    (data?.code === "USER_BANNED_PERMANENT" || data?.code === "USER_BANNED_TEMPORARY")
  ) {
    return {
      code: data.code,
      message: data.message || "Your account is restricted.",
      reason: data.reason ?? null,
      isPermanent: data.isPermanent,
      banEndAt: data.banEndAt ?? null,
    };
  }
  return null;
}

export function extractErrorMessage(err: unknown, fallback = "Something went wrong."): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as
      | { message?: string; detail?: string; title?: string; errors?: Record<string, string[]> }
      | string
      | undefined;
    if (typeof data === "string" && data.trim()) return data;
    if (data && typeof data === "object") {
      const firstValidationError = data.errors
        ? Object.values(data.errors).flat().find(Boolean)
        : undefined;
      const isGenericValidationDetail =
        !data.detail ||
        data.detail.trim().toLowerCase() === "one or more validation errors occurred.";
      if (isGenericValidationDetail && firstValidationError) return firstValidationError;
      if (data.detail) return data.detail;
      if (data.message) return data.message;
      if (firstValidationError) return firstValidationError;
      return data.title || err.message;
    }
    return err.message;
  }
  return fallback;
}
