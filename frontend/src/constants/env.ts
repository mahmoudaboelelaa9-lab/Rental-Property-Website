export const ENV = {
  API_BASE_URL:
    (import.meta.env.VITE_API_BASE_URL as string | undefined) || "https://localhost:7102/api",
  APP_NAME:
    (import.meta.env.VITE_APP_NAME as string | undefined) || "Sakan Rental Property Management",
  SENTRY_DSN: (import.meta.env.VITE_SENTRY_DSN as string | undefined) || "",
  IS_DEV: Boolean(import.meta.env.DEV),
} as const;
