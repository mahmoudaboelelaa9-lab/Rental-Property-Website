export type ExpenseCategory = "Maintenance" | "Service Order" | "Penalty" | "Other";

export interface LandlordExpense {
  expenseId: number;
  landlordId: number;
  landlordName: string;
  expenseDate: string;
  amount: number;
  category: ExpenseCategory;
  description?: string | null;
  orderId?: number | null;
  orderSummary?: string | null;
  maintenanceReqId?: number | null;
  maintenanceSummary?: string | null;
  penaltyId?: number | null;
  penaltyReason?: string | null;
  isManual: boolean;
}

export interface CreateLandlordExpensePayload {
  amount: number;
  expenseDate?: string | null;
  description: string;
}

export interface UpdateLandlordExpensePayload {
  amount: number;
  expenseDate?: string | null;
  description: string;
}

export interface ExpenseCategoryBreakdown {
  category: string;
  count: number;
  totalAmount: number;
  averageAmount: number;
  minAmount: number;
  maxAmount: number;
  sharePercent: number;
}

export interface LandlordFinancialSummary {
  fromDate?: string | null;
  toDate?: string | null;
  totalRentCollected: number;
  totalOverdueBalance: number;
  totalExpenses: number;
  netIncome: number;
  expenseCount: number;
  categoryBreakdown: ExpenseCategoryBreakdown[];
}
