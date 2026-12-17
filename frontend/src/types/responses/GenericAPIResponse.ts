export interface GenericAPIResponse<T = unknown> {
  data: T;
  message?: string;
  success?: boolean;
}

export interface MessageResponse {
  message: string;
}
