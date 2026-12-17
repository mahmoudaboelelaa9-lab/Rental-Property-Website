import { apiClient } from "../../api/axiosClient";
import type { PagedResponse } from "../../types/responses/PagedResponse";
import type {
  CreateLandlordExpensePayload,
  LandlordExpense,
  LandlordFinancialSummary,
  UpdateLandlordExpensePayload,
} from "./types";

export const expensesApi = {
  async getMyExpenses(params?: {
    category?: string;
    from?: string;
    to?: string;
  }): Promise<LandlordExpense[]> {
    const { data } = await apiClient.get<PagedResponse<LandlordExpense>>("/landlord/expenses", {
      params: {
        category: params?.category || undefined,
        from: params?.from || undefined,
        to: params?.to || undefined,
        pageNumber: 1,
        pageSize: 100,
      },
    });
    return data.items;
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

  async getFinancialSummary(params?: {
    from?: string;
    to?: string;
  }): Promise<LandlordFinancialSummary> {
    const { data } = await apiClient.get<LandlordFinancialSummary>("/landlord/finance/summary", {
      params: {
        from: params?.from || undefined,
        to: params?.to || undefined,
      },
    });
    return data;
  },
};
