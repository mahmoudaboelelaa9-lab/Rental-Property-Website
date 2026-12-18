using System.ComponentModel.DataAnnotations;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.Validation;

namespace Rental_Property_website.DTOs.Reports;

// ---------------------------------------------------------------------------
// Query DTOs
// ---------------------------------------------------------------------------

[DateOnlyRange(nameof(From), nameof(To), AllowEqual = true, ErrorMessage = "Start date ('from') cannot be after end date ('to').")]
public class ReportDateRangeQuery
{
    public DateOnly? From { get; set; }
    public DateOnly? To { get; set; }

    [AllowedStringValues("json", "csv", ErrorMessage = "Format must be 'json' or 'csv'.")]
    public string? Format { get; set; }
}

[DateOnlyRange(nameof(From), nameof(To), AllowEqual = true, ErrorMessage = "Start date ('from') cannot be after end date ('to').")]
public class DistrictInvoicesReportQuery : PaginationParams
{
    public string? District { get; set; }
    public string? Status { get; set; }
    public string? Type { get; set; }
    public DateOnly? From { get; set; }
    public DateOnly? To { get; set; }
    public string? SortBy { get; set; }

    [AllowedStringValues("asc", "desc", ErrorMessage = "Sort direction must be 'asc' or 'desc'.")]
    public string? SortDir { get; set; }

    [AllowedStringValues("json", "csv", ErrorMessage = "Format must be 'json' or 'csv'.")]
    public string? Format { get; set; }
}

[DateOnlyRange(nameof(From), nameof(To), AllowEqual = true, ErrorMessage = "Start date ('from') cannot be after end date ('to').")]
public class LandlordPropertyStatementQuery : PaginationParams
{
    [Range(1, int.MaxValue, ErrorMessage = "Property ID must be positive.")]
    public int? PropertyId { get; set; }

    public DateOnly? From { get; set; }
    public DateOnly? To { get; set; }
    public string? SortBy { get; set; }

    [AllowedStringValues("asc", "desc", ErrorMessage = "Sort direction must be 'asc' or 'desc'.")]
    public string? SortDir { get; set; }

    [AllowedStringValues("json", "csv", ErrorMessage = "Format must be 'json' or 'csv'.")]
    public string? Format { get; set; }
}

[DateOnlyRange(nameof(From), nameof(To), AllowEqual = true, ErrorMessage = "Start date ('from') cannot be after end date ('to').")]
public class MaintenanceAuditReportQuery : PaginationParams
{
    [Range(1, int.MaxValue, ErrorMessage = "Property ID must be positive.")]
    public int? PropertyId { get; set; }

    public string? District { get; set; }
    public string? Status { get; set; }
    public string? Search { get; set; }
    public DateOnly? From { get; set; }
    public DateOnly? To { get; set; }
    public string? SortBy { get; set; }

    [AllowedStringValues("asc", "desc", ErrorMessage = "Sort direction must be 'asc' or 'desc'.")]
    public string? SortDir { get; set; }

    [AllowedStringValues("json", "csv", ErrorMessage = "Format must be 'json' or 'csv'.")]
    public string? Format { get; set; }
}

[DateOnlyRange(nameof(From), nameof(To), AllowEqual = true, ErrorMessage = "Start date ('from') cannot be after end date ('to').")]
public class GovernanceLedgerReportQuery : PaginationParams
{
    [AllowedStringValues("Tenant", "Landlord", ErrorMessage = "RecipientRole must be 'Tenant' or 'Landlord'.")]
    public string? RecipientRole { get; set; }

    [AllowedStringValues("Addition", "Deduction", "Ban", ErrorMessage = "PenaltyType must be 'Addition', 'Deduction', or 'Ban'.")]
    public string? PenaltyType { get; set; }

    [AllowedStringValues("Direct", "Complaint", ErrorMessage = "Source must be 'Direct' or 'Complaint'.")]
    public string? Source { get; set; }

    public string? Search { get; set; }
    public DateOnly? From { get; set; }
    public DateOnly? To { get; set; }
    public string? SortBy { get; set; }

    [AllowedStringValues("asc", "desc", ErrorMessage = "Sort direction must be 'asc' or 'desc'.")]
    public string? SortDir { get; set; }

    [AllowedStringValues("json", "csv", ErrorMessage = "Format must be 'json' or 'csv'.")]
    public string? Format { get; set; }
}

// ---------------------------------------------------------------------------
// Shared & Managerial Reports (M1 - M10)
// ---------------------------------------------------------------------------

public class LabelCountDto
{
    public string Label { get; set; } = string.Empty;
    public int Count { get; set; }
    public decimal SharePercent { get; set; }
}

public class M1PlatformOverviewReportDto
{
    public DateTime GeneratedAtUtc { get; set; }
    public int TotalUsers { get; set; }
    public int AdminsCount { get; set; }
    public int LandlordsCount { get; set; }
    public int TenantsCount { get; set; }
    public int ActiveUsersCount { get; set; }
    public int BannedUsersCount { get; set; }
    public int InactiveUsersCount { get; set; }
    public int TotalProperties { get; set; }
    public int TotalLeases { get; set; }
    public int ActiveLeasesCount { get; set; }
    public int PendingTerminationLeasesCount { get; set; }
    public List<LabelCountDto> UsersByRole { get; set; } = new();
    public List<LabelCountDto> PropertiesByStatus { get; set; } = new();
    public List<LabelCountDto> LeasesByStatus { get; set; } = new();
}

public class PaymentMethodSummaryDto
{
    public string Method { get; set; } = string.Empty;
    public int Count { get; set; }
    public decimal TotalAmount { get; set; }
    public decimal AverageAmount { get; set; }
}

public class RevenueMonthlyTrendDto
{
    public string YearMonth { get; set; } = string.Empty;
    public decimal BilledAmount { get; set; }
    public decimal CollectedAmount { get; set; }
}

public class M2RevenueCollectionReportDto
{
    public DateOnly? FromDate { get; set; }
    public DateOnly? ToDate { get; set; }
    public int CompletedPaymentsCount { get; set; }
    public decimal TotalCollected { get; set; }
    public decimal AveragePayment { get; set; }
    public decimal MinPayment { get; set; }
    public decimal MaxPayment { get; set; }
    public decimal TotalBilled { get; set; }
    public decimal CollectionRatePercent { get; set; }
    public decimal TotalOverdueBalance { get; set; }
    public int OverdueInvoicesCount { get; set; }
    public List<PaymentMethodSummaryDto> ByPaymentMethod { get; set; } = new();
    public List<RevenueMonthlyTrendDto> MonthlyTrend { get; set; } = new();
}

public class DistrictPricingItemDto
{
    public string District { get; set; } = string.Empty;
    public int PropertyCount { get; set; }
    public decimal MinRent { get; set; }
    public decimal MaxRent { get; set; }
    public decimal AvgRent { get; set; }
    public decimal AvgSize { get; set; }
    public decimal AvgPricePerSqm { get; set; }
}

public class M3DistrictPricingReportDto
{
    public int TotalProperties { get; set; }
    public decimal PlatformAvgRent { get; set; }
    public decimal PlatformMinRent { get; set; }
    public decimal PlatformMaxRent { get; set; }
    public decimal PlatformAvgSize { get; set; }
    public List<DistrictPricingItemDto> Districts { get; set; } = new();
}

public class DistrictOccupancyItemDto
{
    public string District { get; set; } = string.Empty;
    public int TotalProperties { get; set; }
    public int RentedCount { get; set; }
    public int AvailableCount { get; set; }
    public int UnderMaintenanceCount { get; set; }
    public int PendingApprovalCount { get; set; }
    public int InactiveCount { get; set; }
    public decimal OccupancyRatePercent { get; set; }
}

public class M4DistrictOccupancyReportDto
{
    public int TotalProperties { get; set; }
    public int TotalRented { get; set; }
    public int TotalAvailable { get; set; }
    public decimal PlatformOccupancyRatePercent { get; set; }
    public List<DistrictOccupancyItemDto> Districts { get; set; } = new();
}

public class RatingBenchmarkGroupDto
{
    public string EntityType { get; set; } = string.Empty;
    public int RatedCount { get; set; }
    public int TotalReviews { get; set; }
    public decimal AvgRating { get; set; }
    public decimal MinRating { get; set; }
    public decimal MaxRating { get; set; }
}

public class RatedEntityItemDto
{
    public string Name { get; set; } = string.Empty;
    public string? Subtitle { get; set; }
    public decimal AvgRating { get; set; }
    public int ReviewCount { get; set; }
}

public class M5RatingsBenchmarkReportDto
{
    public RatingBenchmarkGroupDto PropertiesStats { get; set; } = new();
    public RatingBenchmarkGroupDto LandlordsStats { get; set; } = new();
    public RatingBenchmarkGroupDto TenantsStats { get; set; } = new();
    public List<RatedEntityItemDto> TopProperties { get; set; } = new();
    public List<RatedEntityItemDto> BottomProperties { get; set; } = new();
    public List<RatedEntityItemDto> TopLandlords { get; set; } = new();
    public List<RatedEntityItemDto> BottomLandlords { get; set; } = new();
    public List<RatedEntityItemDto> TopTenants { get; set; } = new();
    public List<RatedEntityItemDto> BottomTenants { get; set; } = new();
}

public class DistrictMaintenanceKpiItemDto
{
    public string District { get; set; } = string.Empty;
    public int RequestCount { get; set; }
    public int ResolvedCount { get; set; }
    public decimal TotalCost { get; set; }
    public decimal AvgCost { get; set; }
}

public class M6MaintenanceKpisReportDto
{
    public DateOnly? FromDate { get; set; }
    public DateOnly? ToDate { get; set; }
    public int TotalRequests { get; set; }
    public int OpenCount { get; set; }
    public int InProgressCount { get; set; }
    public int ResolvedCount { get; set; }
    public int ClosedCount { get; set; }
    public decimal AvgResolutionDays { get; set; }
    public int MinResolutionDays { get; set; }
    public int MaxResolutionDays { get; set; }
    public decimal TotalEstimatedCost { get; set; }
    public decimal TotalActualCost { get; set; }
    public decimal AvgActualCost { get; set; }
    public decimal MinActualCost { get; set; }
    public decimal MaxActualCost { get; set; }
    public decimal TotalRecordedExpenses { get; set; }
    public List<LabelCountDto> ByStatus { get; set; } = new();
    public List<DistrictMaintenanceKpiItemDto> ByDistrict { get; set; } = new();
}

public class MarketplaceCategoryKpiItemDto
{
    public string Category { get; set; } = string.Empty;
    public int LineItemsCount { get; set; }
    public int TotalQuantity { get; set; }
    public decimal TotalSpend { get; set; }
    public decimal AvgUnitPrice { get; set; }
    public decimal SharePercent { get; set; }
}

public class M7MarketplaceKpisReportDto
{
    public DateOnly? FromDate { get; set; }
    public DateOnly? ToDate { get; set; }
    public int TotalOrders { get; set; }
    public int CompletedOrders { get; set; }
    public int PendingOrActiveOrders { get; set; }
    public int CancelledOrders { get; set; }
    public decimal TotalOrderValue { get; set; }
    public decimal AvgOrderTotal { get; set; }
    public decimal MinOrderTotal { get; set; }
    public decimal MaxOrderTotal { get; set; }
    public List<MarketplaceCategoryKpiItemDto> Categories { get; set; } = new();
}

public class M8GovernanceKpisReportDto
{
    public DateOnly? FromDate { get; set; }
    public DateOnly? ToDate { get; set; }
    public int TotalComplaints { get; set; }
    public int OpenComplaints { get; set; }
    public int InProgressComplaints { get; set; }
    public int ResolvedComplaints { get; set; }
    public int DismissedComplaints { get; set; }
    public decimal AvgComplaintResolutionHours { get; set; }
    public decimal MinComplaintResolutionHours { get; set; }
    public decimal MaxComplaintResolutionHours { get; set; }
    public int TotalFinancialPenaltiesCount { get; set; }
    public decimal TotalFinancialPenaltiesAmount { get; set; }
    public decimal AvgFinancialPenaltyAmount { get; set; }
    public decimal MinFinancialPenaltyAmount { get; set; }
    public decimal MaxFinancialPenaltyAmount { get; set; }
    public int DirectPenaltiesCount { get; set; }
    public decimal DirectPenaltiesAmount { get; set; }
    public int ComplaintPenaltiesCount { get; set; }
    public decimal ComplaintPenaltiesAmount { get; set; }
    public int TotalBansIssued { get; set; }
    public int ActiveBansCount { get; set; }
    public int PermanentBansCount { get; set; }
    public int TemporaryActiveBansCount { get; set; }
    public List<LabelCountDto> ComplaintsByStatus { get; set; } = new();
    public List<LabelCountDto> ComplaintsByRole { get; set; } = new();
    public List<LabelCountDto> PenaltiesBySource { get; set; } = new();
}

public class BenchmarkExpenseCategoryDto
{
    public string Category { get; set; } = string.Empty;
    public int Count { get; set; }
    public decimal TotalAmount { get; set; }
    public decimal AvgAmount { get; set; }
    public decimal MinAmount { get; set; }
    public decimal MaxAmount { get; set; }
    public decimal SharePercent { get; set; }
}

public class LandlordNetBenchmarkItemDto
{
    public string LandlordName { get; set; } = string.Empty;
    public int PropertyCount { get; set; }
    public decimal RentCollected { get; set; }
    public decimal TotalExpenses { get; set; }
    public decimal NetIncome { get; set; }
}

public class M9LandlordNetBenchmarkReportDto
{
    public DateOnly? FromDate { get; set; }
    public DateOnly? ToDate { get; set; }
    public int LandlordCount { get; set; }
    public decimal TotalRentCollected { get; set; }
    public decimal TotalExpenses { get; set; }
    public decimal TotalNetIncome { get; set; }
    public decimal AvgLandlordNetIncome { get; set; }
    public decimal MinLandlordNetIncome { get; set; }
    public decimal MaxLandlordNetIncome { get; set; }
    public List<BenchmarkExpenseCategoryDto> ExpensesByCategory { get; set; } = new();
    public List<LandlordNetBenchmarkItemDto> Landlords { get; set; } = new();
}

public class FunnelStageItemDto
{
    public string Stage { get; set; } = string.Empty;
    public int Count { get; set; }
    public decimal ConversionPercent { get; set; }
}

public class M10LeasingFunnelReportDto
{
    public DateOnly? FromDate { get; set; }
    public DateOnly? ToDate { get; set; }
    public int TotalViewings { get; set; }
    public int CompletedViewings { get; set; }
    public int NoShowViewings { get; set; }
    public int CancelledViewings { get; set; }
    public int ScheduledViewings { get; set; }
    public decimal ViewingCompletionRatePercent { get; set; }
    public decimal ViewingNoShowRatePercent { get; set; }
    public int TotalApplications { get; set; }
    public int ApprovedApplications { get; set; }
    public int RejectedApplications { get; set; }
    public int PendingApplications { get; set; }
    public int WithdrawnApplications { get; set; }
    public decimal ApplicationApprovalRatePercent { get; set; }
    public int TotalLeases { get; set; }
    public int ActiveLeases { get; set; }
    public decimal AvgLeaseDurationDays { get; set; }
    public int MinLeaseDurationDays { get; set; }
    public int MaxLeaseDurationDays { get; set; }
    public decimal AvgSecurityDeposit { get; set; }
    public decimal MinSecurityDeposit { get; set; }
    public decimal MaxSecurityDeposit { get; set; }
    public List<FunnelStageItemDto> FunnelStages { get; set; } = new();
}

// ---------------------------------------------------------------------------
// Detailed Tabular Reports (D1 - D4)
// ---------------------------------------------------------------------------

public class D1DistrictInvoiceRowDto
{
    public string District { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public string Type { get; set; } = string.Empty;
    public int InvoiceCount { get; set; }
    public decimal OriginalTotal { get; set; }
    public decimal NetAdjustments { get; set; }
    public decimal BilledTotal { get; set; }
    public decimal PaidTotal { get; set; }
    public decimal BalanceDue { get; set; }
}

public class D1DistrictInvoiceSummaryDto
{
    public int TotalInvoices { get; set; }
    public decimal TotalOriginal { get; set; }
    public decimal TotalAdjustments { get; set; }
    public decimal TotalBilled { get; set; }
    public decimal TotalPaid { get; set; }
    public decimal TotalBalanceDue { get; set; }
}

public class DistrictBillingChartItemDto
{
    public string District { get; set; } = string.Empty;
    public decimal BilledTotal { get; set; }
    public decimal PaidTotal { get; set; }
    public decimal BalanceDue { get; set; }
}

public class D1DistrictInvoicesReportDto
{
    public D1DistrictInvoiceSummaryDto Summary { get; set; } = new();
    public List<DistrictBillingChartItemDto> DistrictChartSeries { get; set; } = new();
    public PagedResult<D1DistrictInvoiceRowDto> Data { get; set; } = new();
}

public class D2PropertyStatementRowDto
{
    public int PropertyId { get; set; }
    public string PropertyAddress { get; set; } = string.Empty;
    public string District { get; set; } = string.Empty;
    public string YearMonth { get; set; } = string.Empty;
    public decimal RentCollected { get; set; }
    public decimal MaintenanceExpenses { get; set; }
    public decimal ServiceOrderExpenses { get; set; }
    public decimal PenaltyExpenses { get; set; }
    public decimal OtherExpenses { get; set; }
    public decimal TotalExpenses { get; set; }
    public decimal NetCashFlow { get; set; }
}

public class D2PortfolioSummaryDto
{
    public decimal TotalRentCollected { get; set; }
    public decimal TotalOverdueBalance { get; set; }
    public decimal TotalExpenses { get; set; }
    public decimal NetIncome { get; set; }
}

public class LandlordReportPropertyOptionDto
{
    public int PropertyId { get; set; }
    public string Address { get; set; } = string.Empty;
    public string District { get; set; } = string.Empty;
}

public class D2MonthlyCashFlowChartItemDto
{
    public string YearMonth { get; set; } = string.Empty;
    public decimal RentCollected { get; set; }
    public decimal TotalExpenses { get; set; }
    public decimal NetCashFlow { get; set; }
}

public class D2PropertyStatementReportDto
{
    public D2PortfolioSummaryDto PortfolioSummary { get; set; } = new();
    public List<LandlordReportPropertyOptionDto> Properties { get; set; } = new();
    public List<D2MonthlyCashFlowChartItemDto> MonthlyChartSeries { get; set; } = new();
    public PagedResult<D2PropertyStatementRowDto> Data { get; set; } = new();
}

public class D3MaintenanceAuditRowDto
{
    public int ReqId { get; set; }
    public int PropertyId { get; set; }
    public string PropertyAddress { get; set; } = string.Empty;
    public string District { get; set; } = string.Empty;
    public string LandlordName { get; set; } = string.Empty;
    public string TenantName { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public DateOnly RequestDate { get; set; }
    public DateOnly? ResolvedDate { get; set; }
    public int? ResolutionDays { get; set; }
    public string? ResolutionMethod { get; set; }
    public decimal? EstimatedCost { get; set; }
    public decimal? ActualCost { get; set; }
    public decimal RecordedExpense { get; set; }
}

public class D3MaintenanceAuditSummaryDto
{
    public int TotalRequests { get; set; }
    public int ResolvedRequests { get; set; }
    public decimal TotalEstimatedCost { get; set; }
    public decimal TotalActualCost { get; set; }
    public decimal TotalRecordedExpense { get; set; }
    public decimal AvgResolutionDays { get; set; }
}

public class D3PropertyCostChartItemDto
{
    public string PropertyAddress { get; set; } = string.Empty;
    public int RequestsCount { get; set; }
    public decimal TotalActualCost { get; set; }
    public decimal TotalRecordedExpense { get; set; }
}

public class D3MaintenanceAuditReportDto
{
    public D3MaintenanceAuditSummaryDto Summary { get; set; } = new();
    public List<D3PropertyCostChartItemDto> PropertyCostChart { get; set; } = new();
    public PagedResult<D3MaintenanceAuditRowDto> Data { get; set; } = new();
}

public class D4GovernanceLedgerRowDto
{
    public int PenaltyId { get; set; }
    public string RecipientRole { get; set; } = string.Empty;
    public string RecipientName { get; set; } = string.Empty;
    public string RecipientUserName { get; set; } = string.Empty;
    public string PenaltyType { get; set; } = string.Empty;
    public string Source { get; set; } = string.Empty;
    public string IssuingAdminName { get; set; } = string.Empty;
    public string? Reason { get; set; }
    public decimal Amount { get; set; }
    public string BanPeriodSummary { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public DateTime IssuedAt { get; set; }
    public string? PropertyAddress { get; set; }
}

public class D4GovernanceLedgerSummaryDto
{
    public int TotalEntries { get; set; }
    public int DirectCount { get; set; }
    public int ComplaintLinkedCount { get; set; }
    public decimal TotalAdditionsAmount { get; set; }
    public decimal TotalDeductionsAmount { get; set; }
    public int BansCount { get; set; }
}

public class D4SourceBreakdownChartItemDto
{
    public string Category { get; set; } = string.Empty;
    public int DirectCount { get; set; }
    public int ComplaintCount { get; set; }
    public decimal TotalAmount { get; set; }
}

public class D4GovernanceLedgerReportDto
{
    public D4GovernanceLedgerSummaryDto Summary { get; set; } = new();
    public List<D4SourceBreakdownChartItemDto> SourceBreakdownChart { get; set; } = new();
    public PagedResult<D4GovernanceLedgerRowDto> Data { get; set; } = new();
}
