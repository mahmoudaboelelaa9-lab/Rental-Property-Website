using Rental_Property_website.DTOs.Reports;

namespace Rental_Property_website.Services.Interfaces
{
    public interface IManagerialReportService
    {
        Task<M1PlatformOverviewReportDto> GetPlatformOverviewAsync(CancellationToken ct = default);
        Task<M2RevenueCollectionReportDto> GetRevenueCollectionAsync(ReportDateRangeQuery query, CancellationToken ct = default);
        Task<M3DistrictPricingReportDto> GetDistrictPricingAsync(CancellationToken ct = default);
        Task<M4DistrictOccupancyReportDto> GetDistrictOccupancyAsync(CancellationToken ct = default);
        Task<M5RatingsBenchmarkReportDto> GetRatingsBenchmarkAsync(CancellationToken ct = default);
        Task<M6MaintenanceKpisReportDto> GetMaintenanceKpisAsync(ReportDateRangeQuery query, CancellationToken ct = default);
        Task<M7MarketplaceKpisReportDto> GetMarketplaceKpisAsync(ReportDateRangeQuery query, CancellationToken ct = default);
        Task<M8GovernanceKpisReportDto> GetGovernanceKpisAsync(ReportDateRangeQuery query, CancellationToken ct = default);
        Task<M9LandlordNetBenchmarkReportDto> GetLandlordNetBenchmarkAsync(ReportDateRangeQuery query, CancellationToken ct = default);
        Task<M10LeasingFunnelReportDto> GetLeasingFunnelAsync(ReportDateRangeQuery query, CancellationToken ct = default);

        Task<(byte[] Bytes, string FileName)> ExportCsvAsync(
            string reportKey,
            ReportDateRangeQuery query,
            CancellationToken ct = default);
    }
}
