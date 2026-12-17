import { DEFAULT_PAGE_SIZE, OPTIONS_FETCH_PAGE_SIZE } from "../../../constants/pagination";
import { apiClient } from "../client";
import type { PagedResponse } from "../../../types/responses/PagedResponse";
import type {
  CreateLandlordExpensePayload,
  LandlordExpense,
  LandlordFinancialSummary,
  UpdateLandlordExpensePayload,
} from "../../../types/dtos/ExpenseDtos";

export const expensesApi = {
  async getMyExpensesPaged(
    params?: {
      category?: string;
      from?: string;
      to?: string;
      pageNumber?: number;
      pageSize?: number;
    },
    signal?: AbortSignal
  ): Promise<PagedResponse<LandlordExpense>> {
    const { data } = await apiClient.get<PagedResponse<LandlordExpense>>("/landlord/expenses", {
      signal,
      params: {
        category: params?.category || undefined,
        from: params?.from || undefined,
        to: params?.to || undefined,
        pageNumber: params?.pageNumber ?? 1,
        pageSize: params?.pageSize ?? DEFAULT_PAGE_SIZE,
      },
    });
    return data;
  },

  async getMyExpenses(
    params?: { category?: string; from?: string; to?: string },
    signal?: AbortSignal
  ): Promise<LandlordExpense[]> {
    const res = await this.getMyExpensesPaged(
      { ...params, pageNumber: 1, pageSize: OPTIONS_FETCH_PAGE_SIZE },
      signal
    );
    return res.items;
  },

  async createManualExpense(payload: CreateLandlordExpensePayload): Promise<LandlordExpense> {
    const { data } = await apiClient.post<LandlordExpense>("/landlord/expenses", payload);
    return data;
  },

  async updateManualExpense(
    expenseId: number,
    payload: UpdateLandlordExpensePayload
  ): Promise<LandlordExpense> {
    const { data } = await apiClient.put<LandlordExpense>(
      `/landlord/expenses/${expenseId}`,
      payload
    );
    return data;
  },

  async deleteManualExpense(expenseId: number): Promise<void> {
    await apiClient.delete(`/landlord/expenses/${expenseId}`);
  },

  async getFinancialSummary(
    params?: { from?: string; to?: string },
    signal?: AbortSignal
  ): Promise<LandlordFinancialSummary> {
    const { data } = await apiClient.get<LandlordFinancialSummary>("/landlord/finance/summary", {
      signal,
      params: {
        from: params?.from || undefined,
        to: params?.to || undefined,
      },
    });
    return data;
  },
};
