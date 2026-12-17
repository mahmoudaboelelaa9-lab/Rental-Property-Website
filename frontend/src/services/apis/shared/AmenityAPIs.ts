import { apiClient } from "../client";
import type { Amenity, AmenityPayload } from "../../../types/dtos/AmenityDtos";

export const amenitiesApi = {
  async getAll(signal?: AbortSignal): Promise<Amenity[]> {
    const { data } = await apiClient.get<Amenity[]>("/amenities", { signal });
    return data;
  },

  async create(payload: AmenityPayload): Promise<Amenity> {
    const { data } = await apiClient.post<Amenity>("/amenities", payload);
    return data;
  },

  async update(id: number, payload: AmenityPayload): Promise<Amenity> {
    const { data } = await apiClient.put<Amenity>(`/amenities/${id}`, payload);
    return data;
  },

  async remove(id: number): Promise<{ message: string }> {
    const { data } = await apiClient.delete<{ message: string }>(`/amenities/${id}`);
    return data;
  },
};
