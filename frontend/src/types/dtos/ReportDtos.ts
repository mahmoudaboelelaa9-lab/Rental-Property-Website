import type { PagedResponse, PaginationQuery } from "../responses/PagedResponse";

export type SortDirection = "asc" | "desc";

export interface ReportDateRangeFilter {
  from?: string;
  to?: string;
}

export interface LabelCountItem {
  label: string;
  count: number;
  sharePercent: number;
}

// ---------------------------------------------------------------------------
// Managerial Reports (M1 - M10)
// ---------------------------------------------------------------------------

export interface M1PlatformOverviewReport {
  generatedAtUtc: string;
  totalUsers: number;
  adminsCount: number;
  landlordsCount: number;
  tenantsCount: number;
  activeUsersCount: number;
  bannedUsersCount: number;
  inactiveUsersCount: number;
  totalProperties: number;
  totalLeases: number;
  activeLeasesCount: number;
  pendingTerminationLeasesCount: number;
  usersByRole: LabelCountItem[];
  propertiesByStatus: LabelCountItem[];
  leasesByStatus: LabelCountItem[];
}

export interface PaymentMethodSummary {
  method: string;
  count: number;
  totalAmount: number;
  averageAmount: number;
}

export interface RevenueMonthlyTrend {
  yearMonth: string;
  billedAmount: number;
  collectedAmount: number;
}

export interface M2RevenueCollectionReport {
  fromDate?: string | null;
  toDate?: string | null;
  completedPaymentsCount: number;
  totalCollected: number;
  averagePayment: number;
  minPayment: number;
  maxPayment: number;
  totalBilled: number;
  collectionRatePercent: number;
  totalOverdueBalance: number;
  overdueInvoicesCount: number;
  byPaymentMethod: PaymentMethodSummary[];
  monthlyTrend: RevenueMonthlyTrend[];
}

export interface DistrictPricingItem {
  district: string;
  propertyCount: number;
  minRent: number;
  maxRent: number;
  avgRent: number;
  avgSize: number;
  avgPricePerSqm: number;
}

export interface M3DistrictPricingReport {
  totalProperties: number;
  platformAvgRent: number;
  platformMinRent: number;
  platformMaxRent: number;
  platformAvgSize: number;
  districts: DistrictPricingItem[];
}

export interface DistrictOccupancyItem {
  district: string;
  totalProperties: number;
  rentedCount: number;
  availableCount: number;
  underMaintenanceCount: number;
  pendingApprovalCount: number;
  inactiveCount: number;
  occupancyRatePercent: number;
}

export interface M4DistrictOccupancyReport {
  totalProperties: number;
  totalRented: number;
  totalAvailable: number;
  platformOccupancyRatePercent: number;
  districts: DistrictOccupancyItem[];
}

export interface RatingBenchmarkGroup {
  entityType: string;
  ratedCount: number;
  totalReviews: number;
  avgRating: number;
  minRating: number;
  maxRating: number;
}

export interface RatedEntityItem {
  name: string;
  subtitle?: string | null;
  avgRating: number;
  reviewCount: number;
}

export interface M5RatingsBenchmarkReport {
  propertiesStats: RatingBenchmarkGroup;
  landlordsStats: RatingBenchmarkGroup;
  tenantsStats: RatingBenchmarkGroup;
  topProperties: RatedEntityItem[];
  bottomProperties: RatedEntityItem[];
  topLandlords: RatedEntityItem[];
  bottomLandlords: RatedEntityItem[];
  topTenants: RatedEntityItem[];
  bottomTenants: RatedEntityItem[];
}

export interface DistrictMaintenanceKpiItem {
  district: string;
  requestCount: number;
  resolvedCount: number;
  totalCost: number;
  avgCost: number;
}

export interface M6MaintenanceKpisReport {
  fromDate?: string | null;
  toDate?: string | null;
  totalRequests: number;
  openCount: number;
  inProgressCount: number;
  resolvedCount: number;
  closedCount: number;
  avgResolutionDays: number;
  minResolutionDays: number;
  maxResolutionDays: number;
  totalEstimatedCost: number;
  totalActualCost: number;
  avgActualCost: number;
  minActualCost: number;
  maxActualCost: number;
  totalRecordedExpenses: number;
  byStatus: LabelCountItem[];
  byDistrict: DistrictMaintenanceKpiItem[];
}

export interface MarketplaceCategoryKpiItem {
  category: string;
  lineItemsCount: number;
  totalQuantity: number;
  totalSpend: number;
  avgUnitPrice: number;
  sharePercent: number;
}

export interface M7MarketplaceKpisReport {
  fromDate?: string | null;
  toDate?: string | null;
  totalOrders: number;
  completedOrders: number;
  pendingOrActiveOrders: number;
  cancelledOrders: number;
  totalOrderValue: number;
  avgOrderTotal: number;
  minOrderTotal: number;
  maxOrderTotal: number;
  categories: MarketplaceCategoryKpiItem[];
}

export interface M8GovernanceKpisReport {
  fromDate?: string | null;
  toDate?: string | null;
  totalComplaints: number;
  openComplaints: number;
  inProgressComplaints: number;
  resolvedComplaints: number;
  dismissedComplaints: number;
  avgComplaintResolutionHours: number;
  minComplaintResolutionHours: number;
  maxComplaintResolutionHours: number;
  totalFinancialPenaltiesCount: number;
  totalFinancialPenaltiesAmount: number;
  avgFinancialPenaltyAmount: number;
  minFinancialPenaltyAmount: number;
  maxFinancialPenaltyAmount: number;
  directPenaltiesCount: number;
  directPenaltiesAmount: number;
  complaintPenaltiesCount: number;
  complaintPenaltiesAmount: number;
  totalBansIssued: number;
  activeBansCount: number;
  permanentBansCount: number;
  temporaryActiveBansCount: number;
  complaintsByStatus: LabelCountItem[];
  complaintsByRole: LabelCountItem[];
  penaltiesBySource: LabelCountItem[];
}

export interface BenchmarkExpenseCategory {
  category: string;
  count: number;
  totalAmount: number;
  avgAmount: number;
  minAmount: number;
  maxAmount: number;
  sharePercent: number;
}

export interface LandlordNetBenchmarkItem {
  landlordName: string;
  propertyCount: number;
  rentCollected: number;
  totalExpenses: number;
  netIncome: number;
}

export interface M9LandlordNetBenchmarkReport {
  fromDate?: string | null;
  toDate?: string | null;
  landlordCount: number;
  totalRentCollected: number;
  totalExpenses: number;
  totalNetIncome: number;
  avgLandlordNetIncome: number;
  minLandlordNetIncome: number;
  maxLandlordNetIncome: number;
  expensesByCategory: BenchmarkExpenseCategory[];
  landlords: LandlordNetBenchmarkItem[];
}

export interface FunnelStageItem {
  stage: string;
  count: number;
  conversionPercent: number;
}

export interface M10LeasingFunnelReport {
  fromDate?: string | null;
  toDate?: string | null;
  totalViewings: number;
  completedViewings: number;
  noShowViewings: number;
  cancelledViewings: number;
  scheduledViewings: number;
  viewingCompletionRatePercent: number;
  viewingNoShowRatePercent: number;
  totalApplications: number;
  approvedApplications: number;
  rejectedApplications: number;
  pendingApplications: number;
  withdrawnApplications: number;
  applicationApprovalRatePercent: number;
  totalLeases: number;
  activeLeases: number;
  avgLeaseDurationDays: number;
  minLeaseDurationDays: number;
  maxLeaseDurationDays: number;
  avgSecurityDeposit: number;
  minSecurityDeposit: number;
  maxSecurityDeposit: number;
  funnelStages: FunnelStageItem[];
}

// ---------------------------------------------------------------------------
// Detailed Reports (D1 - D4)
// ---------------------------------------------------------------------------

export interface DistrictInvoicesQuery extends PaginationQuery {
  district?: string;
  status?: string;
  type?: string;
  from?: string;
  to?: string;
  sortBy?: string;
  sortDir?: SortDirection;
}

export interface D1DistrictInvoiceRow {
  district: string;
  status: string;
  type: string;
  invoiceCount: number;
  originalTotal: number;
  netAdjustments: number;
  billedTotal: number;
  paidTotal: number;
  balanceDue: number;
}

export interface D1DistrictInvoicesReport {
  summary: {
    totalInvoices: number;
    totalOriginal: number;
    totalAdjustments: number;
    totalBilled: number;
    totalPaid: number;
    totalBalanceDue: number;
  };
  districtChartSeries: Array<{
    district: string;
    billedTotal: number;
    paidTotal: number;
    balanceDue: number;
  }>;
  data: PagedResponse<D1DistrictInvoiceRow>;
}

export interface LandlordPropertyStatementQuery extends PaginationQuery {
  propertyId?: number;
  from?: string;
  to?: string;
  sortBy?: string;
  sortDir?: SortDirection;
}

export interface D2PropertyStatementRow {
  propertyId: number;
  propertyAddress: string;
  district: string;
  yearMonth: string;
  rentCollected: number;
  maintenanceExpenses: number;
  serviceOrderExpenses: number;
  penaltyExpenses: number;
  otherExpenses: number;
  totalExpenses: number;
  netCashFlow: number;
}

export interface D2PropertyStatementReport {
  portfolioSummary: {
    totalRentCollected: number;
    totalOverdueBalance: number;
    totalExpenses: number;
    netIncome: number;
  };
  properties: Array<{
    propertyId: number;
    address: string;
    district: string;
  }>;
  monthlyChartSeries: Array<{
    yearMonth: string;
    rentCollected: number;
    totalExpenses: number;
    netCashFlow: number;
  }>;
  data: PagedResponse<D2PropertyStatementRow>;
}

export interface MaintenanceAuditQuery extends PaginationQuery {
  propertyId?: number;
  district?: string;
  status?: string;
  search?: string;
  from?: string;
  to?: string;
  sortBy?: string;
  sortDir?: SortDirection;
}

export interface D3MaintenanceAuditRow {
  reqId: number;
  propertyId: number;
  propertyAddress: string;
  district: string;
  landlordName: string;
  tenantName: string;
  description: string;
  status: string;
  requestDate: string;
  resolvedDate?: string | null;
  resolutionDays?: number | null;
  resolutionMethod?: string | null;
  estimatedCost?: number | null;
  actualCost?: number | null;
  recordedExpense: number;
}

export interface D3MaintenanceAuditReport {
  summary: {
    totalRequests: number;
    resolvedRequests: number;
    totalEstimatedCost: number;
    totalActualCost: number;
    totalRecordedExpense: number;
    avgResolutionDays: number;
  };
  propertyCostChart: Array<{
    propertyAddress: string;
    requestsCount: number;
    totalActualCost: number;
    totalRecordedExpense: number;
  }>;
  data: PagedResponse<D3MaintenanceAuditRow>;
}

export interface GovernanceLedgerQuery extends PaginationQuery {
  recipientRole?: string;
  penaltyType?: string;
  source?: string;
  search?: string;
  from?: string;
  to?: string;
  sortBy?: string;
  sortDir?: SortDirection;
}

export interface D4GovernanceLedgerRow {
  penaltyId: number;
  recipientRole: string;
  recipientName: string;
  recipientUserName: string;
  penaltyType: string;
  source: string;
  issuingAdminName: string;
  reason?: string | null;
  amount: number;
  banPeriodSummary: string;
  status: string;
  issuedAt: string;
  propertyAddress?: string | null;
}

export interface D4GovernanceLedgerReport {
  summary: {
    totalEntries: number;
    directCount: number;
    complaintLinkedCount: number;
    totalAdditionsAmount: number;
    totalDeductionsAmount: number;
    bansCount: number;
  };
  sourceBreakdownChart: Array<{
    category: string;
    directCount: number;
    complaintCount: number;
    totalAmount: number;
  }>;
  data: PagedResponse<D4GovernanceLedgerRow>;
}
