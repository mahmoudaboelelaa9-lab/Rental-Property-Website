using Rental_Property_website.DTOs.Applications;

namespace Rental_Property_website.Services.Interfaces;

public interface IApplicationService
{
    Task<ApplicationResponseDto> CreateAsync(int tenantId, CreateApplicationDto dto, CancellationToken ct = default);
    Task<List<ApplicationResponseDto>> GetMyTenantApplicationsAsync(int tenantId, CancellationToken ct = default);
    Task<List<ApplicationResponseDto>> GetMyLandlordApplicationsAsync(
        int landlordId,
        string? status = null,
        int? propertyId = null,
        CancellationToken ct = default);
    Task<DecideApplicationResponseDto> DecideAsync(int landlordId, int applicationId, DecideApplicationDto dto, CancellationToken ct = default);
    Task<CancelApplicationResponseDto> CancelAsync(int tenantId, int applicationId, string? notes, CancellationToken ct = default);
}
