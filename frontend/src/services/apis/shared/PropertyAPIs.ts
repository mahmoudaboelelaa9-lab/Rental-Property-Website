import { apiClient } from "../client";
import type { PagedResponse, PaginationQuery } from "../../../types/responses/PagedResponse";
import type {
  PropertySearchItem,
  PropertySearchQuery,
} from "../../../types/dtos/PropertySearchDtos";
import type { PropertyReviewsSummary } from "../../../types/dtos/ReviewDtos";

export const PropertyAPIs = {
  async searchAvailable(
    query?: PropertySearchQuery,
    signal?: AbortSignal
  ): Promise<PagedResponse<PropertySearchItem>> {
    const { data } = await apiClient.get<PagedResponse<PropertySearchItem>>("/properties", {
      params: {
        district: query?.district || undefined,
        minPrice: query?.minPrice ?? undefined,
        maxPrice: query?.maxPrice ?? undefined,
        minRooms: query?.minRooms ?? undefined,
        amenityIds: query?.amenityIds || undefined,
        search: query?.search || undefined,
        sortBy: query?.sortBy || undefined,
        page: query?.page ?? 1,
        pageSize: query?.pageSize ?? 12,
      },
      signal,
    });
    return data;
  },

  async getDistricts(signal?: AbortSignal): Promise<string[]> {
    const { data } = await apiClient.get<string[]>("/properties/districts", { signal });
    return data;
  },

  async getPropertyReviews(
    propertyId: number,
    pagination?: PaginationQuery,
    signal?: AbortSignal
  ): Promise<PropertyReviewsSummary> {
    const { data } = await apiClient.get<PropertyReviewsSummary>(
      `/properties/${propertyId}/reviews`,
      {
        params: {
          pageNumber: pagination?.page ?? 1,
          pageSize: pagination?.pageSize ?? 5,
        },
        signal,
      }
    );
    return data;
  },
};
