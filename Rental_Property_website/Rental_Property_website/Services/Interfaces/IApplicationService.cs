using Rental_Property_website.DTOs.Applications;
using Rental_Property_website.DTOs.Common;

namespace Rental_Property_website.Services.Interfaces
{
    public interface IApplicationService
    {
        Task<ApplicationResponseDto> CreateAsync(int tenantId, CreateApplicationDto dto, CancellationToken ct = default);
        Task<PagedResult<ApplicationResponseDto>> GetMyTenantApplicationsAsync(
            int tenantId,
            PaginationParams paging,
            CancellationToken ct = default);
        Task<PagedResult<ApplicationResponseDto>> GetMyLandlordApplicationsAsync(
            int landlordId,
            string? status,
            int? propertyId,
            PaginationParams paging,
            CancellationToken ct = default);
        Task<DecideApplicationResponseDto> DecideAsync(int landlordId, int applicationId, DecideApplicationDto dto, CancellationToken ct = default);
        Task<CancelApplicationResponseDto> CancelAsync(int tenantId, int applicationId, string? notes, CancellationToken ct = default);
    }
}
