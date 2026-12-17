import axios from "axios";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "https://localhost:7102/api";

export interface BanErrorPayload {
  code: "USER_BANNED_PERMANENT" | "USER_BANNED_TEMPORARY" | "ACCOUNT_INACTIVE";
  message: string;
  reason?: string | null;
  isPermanent?: boolean;
  banEndAt?: string | null;
  status?: string;
}

export const BAN_STORAGE_KEY = "sakan_ban_notice";
export const BAN_NOTICE_EVENT = "sakan:ban-notice";

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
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
  (error) => {
    const status = error.response?.status;
    const data = error.response?.data as Partial<BanErrorPayload> | undefined;

    if (
      status === 403 &&
      (data?.code === "USER_BANNED_PERMANENT" ||
        data?.code === "USER_BANNED_TEMPORARY" ||
        data?.code === "ACCOUNT_INACTIVE")
    ) {
      const payload: BanErrorPayload = {
        code: data.code,
        message: data.message || "Your account is restricted.",
        reason: data.reason ?? null,
        isPermanent: data.isPermanent,
        banEndAt: data.banEndAt ?? null,
        status: data.status,
      };
      sessionStorage.setItem(BAN_STORAGE_KEY, JSON.stringify(payload));
      window.dispatchEvent(new CustomEvent<BanErrorPayload>(BAN_NOTICE_EVENT, { detail: payload }));
      if (!window.location.pathname.includes("/login") && !window.location.pathname.includes("/banned")) {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        window.location.href = "/banned";
      }
      return Promise.reject(error);
    }

    if (status === 401 && !window.location.pathname.includes("/login")) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      window.location.href = "/login";
    }

    return Promise.reject(error);
  }
);

export function extractBanError(err: unknown): BanErrorPayload | null {
  if (!axios.isAxiosError(err)) return null;
  const data = err.response?.data as Partial<BanErrorPayload> | undefined;
  if (
    err.response?.status === 403 &&
    (data?.code === "USER_BANNED_PERMANENT" ||
      data?.code === "USER_BANNED_TEMPORARY" ||
      data?.code === "ACCOUNT_INACTIVE")
  ) {
    return {
      code: data.code,
      message: data.message || "Your account is restricted.",
      reason: data.reason ?? null,
      isPermanent: data.isPermanent,
      banEndAt: data.banEndAt ?? null,
      status: data.status,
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
      if (data.message) return data.message;
      if (data.detail) return data.detail;
      if (data.errors) {
        const firstValidationError = Object.values(data.errors).flat().find(Boolean);
        if (firstValidationError) return firstValidationError;
      }
      return data.title || err.message;
    }
    return err.message;
  }
  return fallback;
}
