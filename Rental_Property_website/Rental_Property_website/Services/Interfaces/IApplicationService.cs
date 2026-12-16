using Rental_Property_website.DTOs.Applications;

namespace Rental_Property_website.Services.Interfaces;

public interface IApplicationService
{
    Task<ApplicationResponseDto> CreateAsync(int tenantId, CreateApplicationDto dto);
    Task<List<ApplicationResponseDto>> GetMyTenantApplicationsAsync(int tenantId);
    Task<List<ApplicationResponseDto>> GetMyLandlordApplicationsAsync(int landlordId);
    Task<DecideApplicationResponseDto> DecideAsync(int landlordId, int applicationId, DecideApplicationDto dto);
    Task<CancelApplicationResponseDto> CancelAsync(int tenantId, int applicationId, string? notes);
}
