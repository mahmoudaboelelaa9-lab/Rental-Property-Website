import { DEFAULT_PAGE_SIZE, OPTIONS_FETCH_PAGE_SIZE } from "../../../constants/pagination";
import { apiClient } from "../client";
import type { PagedResponse } from "../../../types/responses/PagedResponse";
import type {
  CreateViewingPayload,
  PropertyViewing,
  UpdateViewingStatusPayload,
} from "../../../types/dtos/ViewingDtos";

export const viewingsApi = {
  async schedule(payload: CreateViewingPayload): Promise<PropertyViewing> {
    const { data } = await apiClient.post<PropertyViewing>("/viewings", payload);
    return data;
  },

  async getMyViewingsPaged(
    params?: { status?: string; pageNumber?: number; pageSize?: number },
    signal?: AbortSignal
  ): Promise<PagedResponse<PropertyViewing>> {
    const { data } = await apiClient.get<PagedResponse<PropertyViewing>>("/viewings/mine", {
      signal,
      params: {
        status: params?.status || undefined,
        pageNumber: params?.pageNumber ?? 1,
        pageSize: params?.pageSize ?? DEFAULT_PAGE_SIZE,
      },
    });
    return data;
  },

  async getMyViewings(status?: string, signal?: AbortSignal): Promise<PropertyViewing[]> {
    const res = await this.getMyViewingsPaged(
      { status, pageNumber: 1, pageSize: OPTIONS_FETCH_PAGE_SIZE },
      signal
    );
    return res.items;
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

  async getLandlordViewingsPaged(
    params?: { status?: string; propertyId?: number; pageNumber?: number; pageSize?: number },
    signal?: AbortSignal
  ): Promise<PagedResponse<PropertyViewing>> {
    const { data } = await apiClient.get<PagedResponse<PropertyViewing>>("/landlord/viewings", {
      signal,
      params: {
        status: params?.status || undefined,
        propertyId: params?.propertyId ?? undefined,
        pageNumber: params?.pageNumber ?? 1,
        pageSize: params?.pageSize ?? DEFAULT_PAGE_SIZE,
      },
    });
    return data;
  },

  async getLandlordViewings(
    status?: string,
    propertyId?: number,
    signal?: AbortSignal
  ): Promise<PropertyViewing[]> {
    const res = await this.getLandlordViewingsPaged(
      { status, propertyId, pageNumber: 1, pageSize: OPTIONS_FETCH_PAGE_SIZE },
      signal
    );
    return res.items;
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

  async getAdminViewingsPaged(
    params?: { status?: string; pageNumber?: number; pageSize?: number },
    signal?: AbortSignal
  ): Promise<PagedResponse<PropertyViewing>> {
    const { data } = await apiClient.get<PagedResponse<PropertyViewing>>("/admin/viewings", {
      signal,
      params: {
        status: params?.status || undefined,
        pageNumber: params?.pageNumber ?? 1,
        pageSize: params?.pageSize ?? DEFAULT_PAGE_SIZE,
      },
    });
    return data;
  },

  async getAdminViewings(status?: string, signal?: AbortSignal): Promise<PropertyViewing[]> {
    const res = await this.getAdminViewingsPaged(
      { status, pageNumber: 1, pageSize: OPTIONS_FETCH_PAGE_SIZE },
      signal
    );
    return res.items;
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
