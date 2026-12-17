import { apiClient } from "../client";
import type {
  LandlordReviewItem,
  PropertyReviewItem,
  TenantMyReviewsOverview,
  UpsertLandlordReviewPayload,
  UpsertPropertyReviewPayload,
} from "../../../types/dtos/ReviewDtos";

export const TenantReviewAPIs = {
  async getMyOverview(signal?: AbortSignal): Promise<TenantMyReviewsOverview> {
    const { data } = await apiClient.get<TenantMyReviewsOverview>("/reviews/tenant/mine", {
      signal,
    });
    return data;
  },

  async upsertPropertyReview(payload: UpsertPropertyReviewPayload): Promise<PropertyReviewItem> {
    const { data } = await apiClient.post<PropertyReviewItem>("/reviews/property", payload);
    return data;
  },

  async deletePropertyReview(propertyId: number): Promise<{ message: string }> {
    const { data } = await apiClient.delete<{ message: string }>(
      `/reviews/property/${propertyId}`
    );
    return data;
  },

  async upsertLandlordReview(payload: UpsertLandlordReviewPayload): Promise<LandlordReviewItem> {
    const { data } = await apiClient.post<LandlordReviewItem>("/reviews/landlord", payload);
    return data;
  },

  async deleteLandlordReview(landlordId: number): Promise<{ message: string }> {
    const { data } = await apiClient.delete<{ message: string }>(
      `/reviews/landlord/${landlordId}`
    );
    return data;
  },
};
