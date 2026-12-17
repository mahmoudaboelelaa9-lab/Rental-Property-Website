import {
  DEFAULT_ADMIN_PAGE_SIZE,
  DEFAULT_PAGE_SIZE,
  OPTIONS_FETCH_PAGE_SIZE,
} from "../../../constants/pagination";
import { apiClient } from "../client";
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
} from "../../../types/dtos/BillingDtos";

export const billingApi = {
  async getMyInvoicesPaged(
    params?: { status?: string; type?: string; pageNumber?: number; pageSize?: number },
    signal?: AbortSignal
  ): Promise<PagedResult<TenantInvoiceItem>> {
    const { data } = await apiClient.get<PagedResult<TenantInvoiceItem>>("/invoices/mine", {
      signal,
      params: {
        status: params?.status || undefined,
        type: params?.type || undefined,
        pageNumber: params?.pageNumber ?? 1,
        pageSize: params?.pageSize ?? DEFAULT_PAGE_SIZE,
      },
    });
    return data;
  },

  async getMyInvoices(
    status?: string,
    type?: string,
    signal?: AbortSignal
  ): Promise<TenantInvoiceItem[]> {
    const res = await this.getMyInvoicesPaged(
      { status, type, pageNumber: 1, pageSize: OPTIONS_FETCH_PAGE_SIZE },
      signal
    );
    return res.items;
  },

  async getInvoiceById(invoiceId: number, signal?: AbortSignal): Promise<InvoiceDetail> {
    const { data } = await apiClient.get<InvoiceDetail>(`/invoices/${invoiceId}`, { signal });
    return data;
  },

  async payInvoice(invoiceId: number, payload: PayInvoicePayload): Promise<PayInvoiceResponse> {
    const { data } = await apiClient.post<PayInvoiceResponse>(
      `/invoices/${invoiceId}/pay`,
      payload
    );
    return data;
  },

  async getLandlordPaymentsPaged(
    filters?: {
      propertyId?: number;
      from?: string;
      to?: string;
      pageNumber?: number;
      pageSize?: number;
    },
    signal?: AbortSignal
  ): Promise<PagedResult<LandlordPaymentItem>> {
    const { data } = await apiClient.get<PagedResult<LandlordPaymentItem>>("/landlord/payments", {
      signal,
      params: {
        propertyId: filters?.propertyId || undefined,
        from: filters?.from || undefined,
        to: filters?.to || undefined,
        pageNumber: filters?.pageNumber ?? 1,
        pageSize: filters?.pageSize ?? DEFAULT_PAGE_SIZE,
      },
    });
    return data;
  },

  async getLandlordPayments(
    filters?: { propertyId?: number; from?: string; to?: string },
    signal?: AbortSignal
  ): Promise<LandlordPaymentItem[]> {
    const res = await this.getLandlordPaymentsPaged(
      { ...filters, pageNumber: 1, pageSize: OPTIONS_FETCH_PAGE_SIZE },
      signal
    );
    return res.items;
  },

  async getLandlordOverduePaged(
    params?: { pageNumber?: number; pageSize?: number },
    signal?: AbortSignal
  ): Promise<PagedResult<LandlordOverdueItem>> {
    const { data } = await apiClient.get<PagedResult<LandlordOverdueItem>>("/landlord/overdue", {
      signal,
      params: {
        pageNumber: params?.pageNumber ?? 1,
        pageSize: params?.pageSize ?? DEFAULT_PAGE_SIZE,
      },
    });
    return data;
  },

  async getLandlordOverdue(signal?: AbortSignal): Promise<LandlordOverdueItem[]> {
    const res = await this.getLandlordOverduePaged(
      { pageNumber: 1, pageSize: OPTIONS_FETCH_PAGE_SIZE },
      signal
    );
    return res.items;
  },

  async getAdminInvoices(
    filters?: {
      status?: string;
      type?: string;
      district?: string;
      tenantId?: number;
      leaseId?: number;
      search?: string;
      page?: number;
      pageSize?: number;
    },
    signal?: AbortSignal
  ): Promise<PagedResult<AdminInvoiceItem>> {
    const { data } = await apiClient.get<PagedResult<AdminInvoiceItem>>("/admin/invoices", {
      signal,
      params: {
        status: filters?.status || undefined,
        type: filters?.type || undefined,
        district: filters?.district || undefined,
        tenantId: filters?.tenantId || undefined,
        leaseId: filters?.leaseId || undefined,
        search: filters?.search || undefined,
        page: filters?.page ?? 1,
        pageSize: filters?.pageSize ?? DEFAULT_ADMIN_PAGE_SIZE,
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

  async updateAdminInvoiceStatus(invoiceId: number, status: InvoiceStatus): Promise<InvoiceDetail> {
    const { data } = await apiClient.patch<InvoiceDetail>(`/admin/invoices/${invoiceId}/status`, {
      status,
    });
    return data;
  },

  async markPaymentRefunded(paymentId: number): Promise<InvoiceDetail> {
    const { data } = await apiClient.patch<InvoiceDetail>(`/admin/payments/${paymentId}/refund`);
    return data;
  },
};
