using Rental_Property_website.DTOs.Reports;

namespace Rental_Property_website.Services.Interfaces
{
    public interface IDetailedReportService
    {
        Task<D1DistrictInvoicesReportDto> GetDistrictInvoicesAsync(
            DistrictInvoicesReportQuery query,
            CancellationToken ct = default);

        Task<(byte[] Bytes, string FileName)> ExportDistrictInvoicesCsvAsync(
            DistrictInvoicesReportQuery query,
            CancellationToken ct = default);

        Task<D2PropertyStatementReportDto> GetLandlordPropertyStatementAsync(
            int landlordId,
            LandlordPropertyStatementQuery query,
            CancellationToken ct = default);

        Task<(byte[] Bytes, string FileName)> ExportLandlordPropertyStatementCsvAsync(
            int landlordId,
            LandlordPropertyStatementQuery query,
            CancellationToken ct = default);

        Task<D3MaintenanceAuditReportDto> GetMaintenanceAuditAsync(
            int callerUserId,
            string callerRole,
            MaintenanceAuditReportQuery query,
            CancellationToken ct = default);

        Task<(byte[] Bytes, string FileName)> ExportMaintenanceAuditCsvAsync(
            int callerUserId,
            string callerRole,
            MaintenanceAuditReportQuery query,
            CancellationToken ct = default);

        Task<D4GovernanceLedgerReportDto> GetGovernanceLedgerAsync(
            GovernanceLedgerReportQuery query,
            CancellationToken ct = default);

        Task<(byte[] Bytes, string FileName)> ExportGovernanceLedgerCsvAsync(
            GovernanceLedgerReportQuery query,
            CancellationToken ct = default);
    }
}
