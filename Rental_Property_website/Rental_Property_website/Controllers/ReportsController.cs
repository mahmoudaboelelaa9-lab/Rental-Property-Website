using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Rental_Property_website.DTOs.Reports;
using Rental_Property_website.Extensions;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Controllers;

[ApiController]
public class ReportsController : ControllerBase
{
    private readonly IManagerialReportService _managerialService;
    private readonly IDetailedReportService _detailedService;

    public ReportsController(
        IManagerialReportService managerialService,
        IDetailedReportService detailedService)
    {
        _managerialService = managerialService;
        _detailedService = detailedService;
    }

    private static bool IsCsv(string? format) =>
        string.Equals(format?.Trim(), "csv", StringComparison.OrdinalIgnoreCase);

    private FileContentResult CsvResult((byte[] Bytes, string FileName) export) =>
        File(export.Bytes, "text/csv; charset=utf-8", export.FileName);

    // -----------------------------------------------------------------------
    // 10 Managerial Reports (M1 - M10) — Admin Only
    // -----------------------------------------------------------------------

    [HttpGet("api/admin/reports/managerial/platform-overview")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> GetM1PlatformOverview(
        [FromQuery] ReportDateRangeQuery query,
        CancellationToken ct)
    {
        if (IsCsv(query.Format))
            return CsvResult(await _managerialService.ExportCsvAsync("m1", query, ct));

        return Ok(await _managerialService.GetPlatformOverviewAsync(ct));
    }

    [HttpGet("api/admin/reports/managerial/revenue-collection")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> GetM2RevenueCollection(
        [FromQuery] ReportDateRangeQuery query,
        CancellationToken ct)
    {
        if (IsCsv(query.Format))
            return CsvResult(await _managerialService.ExportCsvAsync("m2", query, ct));

        return Ok(await _managerialService.GetRevenueCollectionAsync(query, ct));
    }

    [HttpGet("api/admin/reports/managerial/district-pricing")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> GetM3DistrictPricing(
        [FromQuery] ReportDateRangeQuery query,
        CancellationToken ct)
    {
        if (IsCsv(query.Format))
            return CsvResult(await _managerialService.ExportCsvAsync("m3", query, ct));

        return Ok(await _managerialService.GetDistrictPricingAsync(ct));
    }

    [HttpGet("api/admin/reports/managerial/district-occupancy")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> GetM4DistrictOccupancy(
        [FromQuery] ReportDateRangeQuery query,
        CancellationToken ct)
    {
        if (IsCsv(query.Format))
            return CsvResult(await _managerialService.ExportCsvAsync("m4", query, ct));

        return Ok(await _managerialService.GetDistrictOccupancyAsync(ct));
    }

    [HttpGet("api/admin/reports/managerial/ratings-benchmark")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> GetM5RatingsBenchmark(
        [FromQuery] ReportDateRangeQuery query,
        CancellationToken ct)
    {
        if (IsCsv(query.Format))
            return CsvResult(await _managerialService.ExportCsvAsync("m5", query, ct));

        return Ok(await _managerialService.GetRatingsBenchmarkAsync(ct));
    }

    [HttpGet("api/admin/reports/managerial/maintenance-kpis")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> GetM6MaintenanceKpis(
        [FromQuery] ReportDateRangeQuery query,
        CancellationToken ct)
    {
        if (IsCsv(query.Format))
            return CsvResult(await _managerialService.ExportCsvAsync("m6", query, ct));

        return Ok(await _managerialService.GetMaintenanceKpisAsync(query, ct));
    }

    [HttpGet("api/admin/reports/managerial/marketplace-kpis")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> GetM7MarketplaceKpis(
        [FromQuery] ReportDateRangeQuery query,
        CancellationToken ct)
    {
        if (IsCsv(query.Format))
            return CsvResult(await _managerialService.ExportCsvAsync("m7", query, ct));

        return Ok(await _managerialService.GetMarketplaceKpisAsync(query, ct));
    }

    [HttpGet("api/admin/reports/managerial/governance-kpis")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> GetM8GovernanceKpis(
        [FromQuery] ReportDateRangeQuery query,
        CancellationToken ct)
    {
        if (IsCsv(query.Format))
            return CsvResult(await _managerialService.ExportCsvAsync("m8", query, ct));

        return Ok(await _managerialService.GetGovernanceKpisAsync(query, ct));
    }

    [HttpGet("api/admin/reports/managerial/landlord-net-benchmark")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> GetM9LandlordNetBenchmark(
        [FromQuery] ReportDateRangeQuery query,
        CancellationToken ct)
    {
        if (IsCsv(query.Format))
            return CsvResult(await _managerialService.ExportCsvAsync("m9", query, ct));

        return Ok(await _managerialService.GetLandlordNetBenchmarkAsync(query, ct));
    }

    [HttpGet("api/admin/reports/managerial/leasing-funnel")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> GetM10LeasingFunnel(
        [FromQuery] ReportDateRangeQuery query,
        CancellationToken ct)
    {
        if (IsCsv(query.Format))
            return CsvResult(await _managerialService.ExportCsvAsync("m10", query, ct));

        return Ok(await _managerialService.GetLeasingFunnelAsync(query, ct));
    }

    // -----------------------------------------------------------------------
    // 4 Detailed Tabular Reports (D1 - D4)
    // -----------------------------------------------------------------------

    [HttpGet("api/admin/reports/detailed/district-invoices")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> GetD1DistrictInvoices(
        [FromQuery] DistrictInvoicesReportQuery query,
        CancellationToken ct)
    {
        if (IsCsv(query.Format))
            return CsvResult(await _detailedService.ExportDistrictInvoicesCsvAsync(query, ct));

        return Ok(await _detailedService.GetDistrictInvoicesAsync(query, ct));
    }

    [HttpGet("api/landlord/reports/detailed/property-statement")]
    [Authorize(Roles = "Landlord")]
    public async Task<IActionResult> GetD2LandlordPropertyStatement(
        [FromQuery] LandlordPropertyStatementQuery query,
        CancellationToken ct)
    {
        var landlordId = User.GetRequiredUserId();
        if (IsCsv(query.Format))
            return CsvResult(await _detailedService.ExportLandlordPropertyStatementCsvAsync(landlordId, query, ct));

        return Ok(await _detailedService.GetLandlordPropertyStatementAsync(landlordId, query, ct));
    }

    [HttpGet("api/reports/detailed/maintenance-audit")]
    [Authorize(Roles = "Landlord,Admin")]
    public async Task<IActionResult> GetD3MaintenanceAudit(
        [FromQuery] MaintenanceAuditReportQuery query,
        CancellationToken ct)
    {
        var userId = User.GetRequiredUserId();
        var role = User.GetRole();
        if (IsCsv(query.Format))
            return CsvResult(await _detailedService.ExportMaintenanceAuditCsvAsync(userId, role, query, ct));

        return Ok(await _detailedService.GetMaintenanceAuditAsync(userId, role, query, ct));
    }

    [HttpGet("api/admin/reports/detailed/governance-ledger")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> GetD4GovernanceLedger(
        [FromQuery] GovernanceLedgerReportQuery query,
        CancellationToken ct)
    {
        if (IsCsv(query.Format))
            return CsvResult(await _detailedService.ExportGovernanceLedgerCsvAsync(query, ct));

        return Ok(await _detailedService.GetGovernanceLedgerAsync(query, ct));
    }
}
