using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Inspections;

namespace Rental_Property_website.Services.Interfaces
{
    public interface IInspectionService
    {
        Task<List<EligibleInspectionLeaseDto>> GetLandlordEligibleLeasesAsync(int landlordId, CancellationToken ct = default);
        Task<PagedResult<InspectionReportListItemDto>> GetLandlordInspectionsAsync(int landlordId, bool? finalized, string? search, PaginationParams paging, CancellationToken ct = default);
        Task<PagedResult<InspectionReportListItemDto>> GetTenantInspectionsAsync(int tenantId, PaginationParams paging, CancellationToken ct = default);
        Task<InspectionReportDetailDto> GetByReportIdAsync(int reportId, int callerUserId, string callerRole, CancellationToken ct = default);
        Task<InspectionReportDetailDto> GetByLeaseIdAsync(int leaseId, int callerUserId, string callerRole, CancellationToken ct = default);
        Task<InspectionReportDetailDto> CreateReportAsync(int landlordId, CreateInspectionReportDto dto, CancellationToken ct = default);
        Task<DamageRecordDto> AddDamageAsync(int landlordId, int reportId, DamageRecordInputDto dto, CancellationToken ct = default);
        Task<DamageRecordDto> UpdateDamageAsync(int landlordId, int reportId, int itemNo, DamageRecordInputDto dto, CancellationToken ct = default);
        Task DeleteDamageAsync(int landlordId, int reportId, int itemNo, CancellationToken ct = default);
        Task<DamageRecordDto> ConvertDamageToMaintenanceAsync(int landlordId, int reportId, int itemNo, CancellationToken ct = default);
    }
}
