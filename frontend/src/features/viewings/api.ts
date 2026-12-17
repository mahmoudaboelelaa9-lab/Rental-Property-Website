import { apiClient } from "../../api/axiosClient";
import type { PagedResponse } from "../../types/responses/PagedResponse";
import type {
  CreateViewingPayload,
  PropertyViewing,
  UpdateViewingStatusPayload,
} from "./types";

export const viewingsApi = {
  async schedule(payload: CreateViewingPayload): Promise<PropertyViewing> {
    const { data } = await apiClient.post<PropertyViewing>("/viewings", payload);
    return data;
  },

  async getMyViewings(status?: string): Promise<PropertyViewing[]> {
    const { data } = await apiClient.get<PagedResponse<PropertyViewing>>("/viewings/mine", {
      params: { status: status || undefined, pageNumber: 1, pageSize: 100 },
    });
    return data.items;
  },

  async updateMyViewing(
    propertyId: number,
    tenantId: number,
    viewingDate: string,
    payload: UpdateViewingStatusPayload
  ): Promise<PropertyViewing> {
    const { data } = await apiClient.put<PropertyViewing>(
      `/viewings/${propertyId}/${tenantId}/${viewingDate}`,
      payload
    );
    return data;
  },

  async getLandlordViewings(status?: string, propertyId?: number): Promise<PropertyViewing[]> {
    const { data } = await apiClient.get<PagedResponse<PropertyViewing>>("/landlord/viewings", {
      params: {
        status: status || undefined,
        propertyId: propertyId ?? undefined,
        pageNumber: 1,
        pageSize: 100,
      },
    });
    return data.items;
  },

  async updateLandlordViewing(
    propertyId: number,
    tenantId: number,
    viewingDate: string,
    payload: UpdateViewingStatusPayload
  ): Promise<PropertyViewing> {
    const { data } = await apiClient.put<PropertyViewing>(
      `/landlord/viewings/${propertyId}/${tenantId}/${viewingDate}`,
      payload
    );
    return data;
  },

  async getAdminViewings(status?: string): Promise<PropertyViewing[]> {
    const { data } = await apiClient.get<PagedResponse<PropertyViewing>>("/admin/viewings", {
      params: { status: status || undefined, pageNumber: 1, pageSize: 100 },
    });
    return data.items;
  },

  async updateAdminViewing(
    propertyId: number,
    tenantId: number,
    viewingDate: string,
    payload: UpdateViewingStatusPayload
  ): Promise<PropertyViewing> {
    const { data } = await apiClient.put<PropertyViewing>(
      `/admin/viewings/${propertyId}/${tenantId}/${viewingDate}`,
      payload
    );
    return data;
  },
};
