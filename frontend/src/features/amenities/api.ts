import { apiClient } from "../../api/axiosClient";
import type { Amenity, AmenityPayload } from "./types";

export const amenitiesApi = {
  async getAll(): Promise<Amenity[]> {
    const { data } = await apiClient.get<Amenity[]>("/amenities");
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
