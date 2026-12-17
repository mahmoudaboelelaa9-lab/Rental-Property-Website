import { apiClient } from "../client";
import type { PagedResponse, PaginationQuery } from "../../../types/responses/PagedResponse";
import type { AmenityDto, CreateAmenityPayload } from "../../../types/dtos/AmenityDtos";

export const AdminAmenityAPIs = {
  async getPaged(
    params?: { search?: string } & PaginationQuery,
    signal?: AbortSignal
  ): Promise<PagedResponse<AmenityDto>> {
    const { data } = await apiClient.get<PagedResponse<AmenityDto>>("/admin/amenities", {
      params: {
        search: params?.search || undefined,
        pageNumber: params?.page ?? 1,
        pageSize: params?.pageSize ?? 20,
      },
      signal,
    });
    return data;
  },

  async getAll(signal?: AbortSignal): Promise<AmenityDto[]> {
    const { data } = await apiClient.get<AmenityDto[]>("/amenities", { signal });
    return data;
  },

  async create(payload: CreateAmenityPayload): Promise<AmenityDto> {
    const { data } = await apiClient.post<AmenityDto>("/admin/amenities", payload);
    return data;
  },

  async update(id: number, payload: CreateAmenityPayload): Promise<AmenityDto> {
    const { data } = await apiClient.put<AmenityDto>(`/admin/amenities/${id}`, payload);
    return data;
  },

  async remove(id: number): Promise<{ message: string }> {
    const { data } = await apiClient.delete<{ message: string }>(`/admin/amenities/${id}`);
    return data;
  },
};
