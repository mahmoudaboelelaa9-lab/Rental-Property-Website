import { apiClient } from "../../api/axiosClient";
import type { PagedResponse } from "../../types/responses/PagedResponse";
import type {
  CancelApplicationResponse,
  CreateApplicationPayload,
  DecideApplicationPayload,
  DecideApplicationResponse,
  RentalApplicationItem,
} from "./types";

export const applicationsApi = {
  async create(payload: CreateApplicationPayload): Promise<RentalApplicationItem> {
    const { data } = await apiClient.post<RentalApplicationItem>("/applications", payload);
    return data;
  },

  async getMine(): Promise<RentalApplicationItem[]> {
    const { data } = await apiClient.get<PagedResponse<RentalApplicationItem>>("/applications/mine", {
      params: { pageNumber: 1, pageSize: 100 },
    });
    return data.items;
  },

  async cancel(applicationId: number): Promise<CancelApplicationResponse> {
    const { data } = await apiClient.put<CancelApplicationResponse>(
      `/applications/${applicationId}/cancel`
    );
    return data;
  },

  async getLandlordApplications(params?: {
    status?: string;
    propertyId?: number;
  }): Promise<RentalApplicationItem[]> {
    const { data } = await apiClient.get<PagedResponse<RentalApplicationItem>>("/landlord/applications", {
      params: {
        status: params?.status || undefined,
        propertyId: params?.propertyId ?? undefined,
        pageNumber: 1,
        pageSize: 100,
      },
    });
    return data.items;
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
