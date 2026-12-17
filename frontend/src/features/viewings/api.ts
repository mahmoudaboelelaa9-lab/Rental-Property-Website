import { apiClient } from "../../api/axiosClient";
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
    const { data } = await apiClient.get<PropertyViewing[]>("/viewings/mine", {
      params: { status: status || undefined },
    });
    return data;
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
    const { data } = await apiClient.get<PropertyViewing[]>("/landlord/viewings", {
      params: { status: status || undefined, propertyId: propertyId ?? undefined },
    });
    return data;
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
    const { data } = await apiClient.get<PropertyViewing[]>("/admin/viewings", {
      params: { status: status || undefined },
    });
    return data;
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
