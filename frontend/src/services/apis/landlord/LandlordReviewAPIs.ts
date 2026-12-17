import { apiClient } from "../client";
import type { PaginationQuery } from "../../../types/responses/PagedResponse";
import type {
  LandlordReviewsDashboard,
  TenantReviewItem,
  TenantReviewsSummary,
  UpsertTenantReviewPayload,
} from "../../../types/dtos/ReviewDtos";

export const LandlordReviewAPIs = {
  async getDashboard(
    params?: { propertyId?: number } & PaginationQuery,
    signal?: AbortSignal
  ): Promise<LandlordReviewsDashboard> {
    const { data } = await apiClient.get<LandlordReviewsDashboard>("/landlord/reviews", {
      params: {
        propertyId: params?.propertyId ?? undefined,
        pageNumber: params?.page ?? 1,
        pageSize: params?.pageSize ?? 10,
      },
      signal,
    });
    return data;
  },

  async upsertTenantReview(payload: UpsertTenantReviewPayload): Promise<TenantReviewItem> {
    const { data } = await apiClient.post<TenantReviewItem>("/reviews/tenant", payload);
    return data;
  },

  async deleteTenantReview(tenantId: number): Promise<{ message: string }> {
    const { data } = await apiClient.delete<{ message: string }>(`/reviews/tenant/${tenantId}`);
    return data;
  },

  async getTenantReviews(
    tenantId: number,
    pagination?: PaginationQuery,
    signal?: AbortSignal
  ): Promise<TenantReviewsSummary> {
    const { data } = await apiClient.get<TenantReviewsSummary>(
      `/landlord/tenants/${tenantId}/reviews`,
      {
        params: {
          pageNumber: pagination?.page ?? 1,
          pageSize: pagination?.pageSize ?? 10,
        },
        signal,
      }
    );
    return data;
  },
};
