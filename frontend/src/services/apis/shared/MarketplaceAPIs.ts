import { DEFAULT_PAGE_SIZE, OPTIONS_FETCH_PAGE_SIZE } from "../../../constants/pagination";
import { apiClient } from "../client";
import type { PagedResponse } from "../../../types/responses/PagedResponse";
import type {
  CreateServiceOrderPayload,
  CreateServicePackagePayload,
  LandlordMaintenanceOption,
  ServiceOrder,
  ServicePackage,
  UpdateServicePackagePayload,
} from "../../../types/dtos/MarketplaceDtos";

export const marketplaceApi = {
  async getActiveCatalogPaged(
    params?: { category?: string; q?: string; pageNumber?: number; pageSize?: number },
    signal?: AbortSignal
  ): Promise<PagedResponse<ServicePackage>> {
    const { data } = await apiClient.get<PagedResponse<ServicePackage>>("/catalog", {
      signal,
      params: {
        category: params?.category || undefined,
        q: params?.q || undefined,
        pageNumber: params?.pageNumber ?? 1,
        pageSize: params?.pageSize ?? DEFAULT_PAGE_SIZE,
      },
    });
    return data;
  },

  async getActiveCatalog(
    category?: string,
    q?: string,
    signal?: AbortSignal
  ): Promise<ServicePackage[]> {
    const res = await this.getActiveCatalogPaged(
      { category, q, pageNumber: 1, pageSize: OPTIONS_FETCH_PAGE_SIZE },
      signal
    );
    return res.items;
  },

  async getAdminCatalogPaged(
    params?: {
      category?: string;
      isActive?: boolean;
      q?: string;
      pageNumber?: number;
      pageSize?: number;
    },
    signal?: AbortSignal
  ): Promise<PagedResponse<ServicePackage>> {
    const { data } = await apiClient.get<PagedResponse<ServicePackage>>("/admin/catalog", {
      signal,
      params: {
        category: params?.category || undefined,
        isActive: params?.isActive === undefined ? undefined : params.isActive,
        q: params?.q || undefined,
        pageNumber: params?.pageNumber ?? 1,
        pageSize: params?.pageSize ?? DEFAULT_PAGE_SIZE,
      },
    });
    return data;
  },

  async getAdminCatalog(
    params?: { category?: string; isActive?: boolean; q?: string },
    signal?: AbortSignal
  ): Promise<ServicePackage[]> {
    const res = await this.getAdminCatalogPaged(
      { ...params, pageNumber: 1, pageSize: OPTIONS_FETCH_PAGE_SIZE },
      signal
    );
    return res.items;
  },

  async createPackage(payload: CreateServicePackagePayload): Promise<ServicePackage> {
    const { data } = await apiClient.post<ServicePackage>("/admin/catalog", payload);
    return data;
  },

  async updatePackage(
    packageId: number,
    payload: UpdateServicePackagePayload
  ): Promise<ServicePackage> {
    const { data } = await apiClient.put<ServicePackage>(`/admin/catalog/${packageId}`, payload);
    return data;
  },

  async togglePackage(packageId: number, isActive?: boolean): Promise<ServicePackage> {
    const { data } = await apiClient.patch<ServicePackage>(
      `/admin/catalog/${packageId}/toggle`,
      isActive === undefined ? {} : { isActive }
    );
    return data;
  },

  async getLinkableMaintenanceRequests(signal?: AbortSignal): Promise<LandlordMaintenanceOption[]> {
    const { data } = await apiClient.get<LandlordMaintenanceOption[]>(
      "/landlord/orders/maintenance-options",
      { signal }
    );
    return data;
  },

  async createOrder(payload: CreateServiceOrderPayload): Promise<ServiceOrder> {
    const { data } = await apiClient.post<ServiceOrder>("/landlord/orders", payload);
    return data;
  },

  async getMyOrdersPaged(
    params?: { status?: string; pageNumber?: number; pageSize?: number },
    signal?: AbortSignal
  ): Promise<PagedResponse<ServiceOrder>> {
    const { data } = await apiClient.get<PagedResponse<ServiceOrder>>("/landlord/orders", {
      signal,
      params: {
        status: params?.status || undefined,
        pageNumber: params?.pageNumber ?? 1,
        pageSize: params?.pageSize ?? DEFAULT_PAGE_SIZE,
      },
    });
    return data;
  },

  async getMyOrders(status?: string, signal?: AbortSignal): Promise<ServiceOrder[]> {
    const res = await this.getMyOrdersPaged(
      { status, pageNumber: 1, pageSize: OPTIONS_FETCH_PAGE_SIZE },
      signal
    );
    return res.items;
  },

  async getOrderById(orderId: number, signal?: AbortSignal): Promise<ServiceOrder> {
    const { data } = await apiClient.get<ServiceOrder>(`/landlord/orders/${orderId}`, { signal });
    return data;
  },

  async updateOrderStatus(orderId: number, status: string): Promise<ServiceOrder> {
    const { data } = await apiClient.patch<ServiceOrder>(`/landlord/orders/${orderId}/status`, {
      status,
    });
    return data;
  },
};
