import { DEFAULT_PAGE_SIZE, OPTIONS_FETCH_PAGE_SIZE } from "../../../constants/pagination";
import { apiClient } from "../client";
import type { PagedResponse } from "../../../types/responses/PagedResponse";
import type {
  CancelApplicationResponse,
  CreateApplicationPayload,
  DecideApplicationPayload,
  DecideApplicationResponse,
  RentalApplicationItem,
} from "../../../types/dtos/ApplicationDtos";

export const applicationsApi = {
  async create(payload: CreateApplicationPayload): Promise<RentalApplicationItem> {
    const { data } = await apiClient.post<RentalApplicationItem>("/applications", payload);
    return data;
  },

  async getMinePaged(
    params?: { pageNumber?: number; pageSize?: number },
    signal?: AbortSignal
  ): Promise<PagedResponse<RentalApplicationItem>> {
    const { data } = await apiClient.get<PagedResponse<RentalApplicationItem>>(
      "/applications/mine",
      {
        signal,
        params: {
          pageNumber: params?.pageNumber ?? 1,
          pageSize: params?.pageSize ?? DEFAULT_PAGE_SIZE,
        },
      }
    );
    return data;
  },

  async getMine(signal?: AbortSignal): Promise<RentalApplicationItem[]> {
    const res = await this.getMinePaged(
      { pageNumber: 1, pageSize: OPTIONS_FETCH_PAGE_SIZE },
      signal
    );
    return res.items;
  },

  async cancel(applicationId: number): Promise<CancelApplicationResponse> {
    const { data } = await apiClient.put<CancelApplicationResponse>(
      `/applications/${applicationId}/cancel`
    );
    return data;
  },

  async getLandlordApplicationsPaged(
    params?: {
      status?: string;
      propertyId?: number;
      pageNumber?: number;
      pageSize?: number;
    },
    signal?: AbortSignal
  ): Promise<PagedResponse<RentalApplicationItem>> {
    const { data } = await apiClient.get<PagedResponse<RentalApplicationItem>>(
      "/landlord/applications",
      {
        signal,
        params: {
          status: params?.status || undefined,
          propertyId: params?.propertyId ?? undefined,
          pageNumber: params?.pageNumber ?? 1,
          pageSize: params?.pageSize ?? DEFAULT_PAGE_SIZE,
        },
      }
    );
    return data;
  },

  async getLandlordApplications(
    params?: { status?: string; propertyId?: number },
    signal?: AbortSignal
  ): Promise<RentalApplicationItem[]> {
    const res = await this.getLandlordApplicationsPaged(
      { ...params, pageNumber: 1, pageSize: OPTIONS_FETCH_PAGE_SIZE },
      signal
    );
    return res.items;
  },

  async decide(
    applicationId: number,
    payload: DecideApplicationPayload
  ): Promise<DecideApplicationResponse> {
    const { data } = await apiClient.put<DecideApplicationResponse>(
      `/landlord/applications/${applicationId}/decide`,
      payload
    );
    return data;
  },
};
