export type ValidationErrorsMap = Record<string, string[]>;

export interface ProblemDetails {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  instance?: string;
  traceId?: string;
  code?: string;
  message?: string;
  errors?: ValidationErrorsMap;
  reason?: string | null;
  isPermanent?: boolean;
  banEndAt?: string | null;
}
