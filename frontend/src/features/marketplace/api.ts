import { apiClient } from "../../api/axiosClient";
import type { PagedResponse } from "../../types/responses/PagedResponse";
import type {
  CreateServiceOrderPayload,
  CreateServicePackagePayload,
  LandlordMaintenanceOption,
  ServiceOrder,
  ServicePackage,
  UpdateServicePackagePayload,
} from "./types";

export const marketplaceApi = {
  async getActiveCatalog(category?: string, q?: string): Promise<ServicePackage[]> {
    const { data } = await apiClient.get<PagedResponse<ServicePackage>>("/catalog", {
      params: {
        category: category || undefined,
        q: q || undefined,
        pageNumber: 1,
        pageSize: 100,
      },
    });
    return data.items;
  },

  async getAdminCatalog(params?: {
    category?: string;
    isActive?: boolean;
    q?: string;
  }): Promise<ServicePackage[]> {
    const { data } = await apiClient.get<PagedResponse<ServicePackage>>("/admin/catalog", {
      params: {
        category: params?.category || undefined,
        isActive: params?.isActive === undefined ? undefined : params.isActive,
        q: params?.q || undefined,
        pageNumber: 1,
        pageSize: 100,
      },
    });
    return data.items;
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

  async getLinkableMaintenanceRequests(): Promise<LandlordMaintenanceOption[]> {
    const { data } = await apiClient.get<LandlordMaintenanceOption[]>(
      "/landlord/orders/maintenance-options"
    );
    return data;
  },

  async createOrder(payload: CreateServiceOrderPayload): Promise<ServiceOrder> {
    const { data } = await apiClient.post<ServiceOrder>("/landlord/orders", payload);
    return data;
  },

  async getMyOrders(status?: string): Promise<ServiceOrder[]> {
    const { data } = await apiClient.get<PagedResponse<ServiceOrder>>("/landlord/orders", {
      params: { status: status || undefined, pageNumber: 1, pageSize: 100 },
    });
    return data.items;
  },

  async getOrderById(orderId: number): Promise<ServiceOrder> {
    const { data } = await apiClient.get<ServiceOrder>(`/landlord/orders/${orderId}`);
    return data;
  },

  async updateOrderStatus(orderId: number, status: string): Promise<ServiceOrder> {
    const { data } = await apiClient.patch<ServiceOrder>(`/landlord/orders/${orderId}/status`, {
      status,
    });
    return data;
  },
};
