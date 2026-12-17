import { apiClient } from "../../api/axiosClient";
import type {
  AdjustInvoicePayload,
  AdminInvoiceItem,
  InvoiceDetail,
  InvoiceStatus,
  LandlordOverdueItem,
  LandlordPaymentItem,
  PagedResult,
  PayInvoicePayload,
  PayInvoiceResponse,
  TenantInvoiceItem,
} from "./types";

export const billingApi = {
  async getMyInvoices(status?: string, type?: string): Promise<TenantInvoiceItem[]> {
    const { data } = await apiClient.get<PagedResult<TenantInvoiceItem>>("/invoices/mine", {
      params: {
        status: status || undefined,
        type: type || undefined,
        pageNumber: 1,
        pageSize: 100,
      },
    });
    return data.items;
  },

  async getInvoiceById(invoiceId: number): Promise<InvoiceDetail> {
    const { data } = await apiClient.get<InvoiceDetail>(`/invoices/${invoiceId}`);
    return data;
  },

  async payInvoice(invoiceId: number, payload: PayInvoicePayload): Promise<PayInvoiceResponse> {
    const { data } = await apiClient.post<PayInvoiceResponse>(
      `/invoices/${invoiceId}/pay`,
      payload
    );
    return data;
  },

  async getLandlordPayments(filters?: {
    propertyId?: number;
    from?: string;
    to?: string;
  }): Promise<LandlordPaymentItem[]> {
    const { data } = await apiClient.get<PagedResult<LandlordPaymentItem>>("/landlord/payments", {
      params: {
        propertyId: filters?.propertyId || undefined,
        from: filters?.from || undefined,
        to: filters?.to || undefined,
        pageNumber: 1,
        pageSize: 100,
      },
    });
    return data.items;
  },

  async getLandlordOverdue(): Promise<LandlordOverdueItem[]> {
    const { data } = await apiClient.get<PagedResult<LandlordOverdueItem>>("/landlord/overdue", {
      params: { pageNumber: 1, pageSize: 100 },
    });
    return data.items;
  },

  async getAdminInvoices(filters?: {
    status?: string;
    type?: string;
    district?: string;
    tenantId?: number;
    leaseId?: number;
    search?: string;
    page?: number;
    pageSize?: number;
  }): Promise<PagedResult<AdminInvoiceItem>> {
    const { data } = await apiClient.get<PagedResult<AdminInvoiceItem>>("/admin/invoices", {
      params: {
        status: filters?.status || undefined,
        type: filters?.type || undefined,
        district: filters?.district || undefined,
        tenantId: filters?.tenantId || undefined,
        leaseId: filters?.leaseId || undefined,
        search: filters?.search || undefined,
        page: filters?.page ?? 1,
        pageSize: filters?.pageSize ?? 20,
      },
    });
    return data;
  },

  async adjustAdminInvoice(
    invoiceId: number,
    payload: AdjustInvoicePayload
  ): Promise<InvoiceDetail> {
    const { data } = await apiClient.post<InvoiceDetail>(
      `/admin/invoices/${invoiceId}/adjust`,
      payload
    );
    return data;
  },

  async updateAdminInvoiceStatus(
    invoiceId: number,
    status: InvoiceStatus
  ): Promise<InvoiceDetail> {
    const { data } = await apiClient.patch<InvoiceDetail>(
      `/admin/invoices/${invoiceId}/status`,
      { status }
    );
    return data;
  },

  async markPaymentRefunded(paymentId: number): Promise<InvoiceDetail> {
    const { data } = await apiClient.patch<InvoiceDetail>(
      `/admin/payments/${paymentId}/refund`
    );
    return data;
  },
};
