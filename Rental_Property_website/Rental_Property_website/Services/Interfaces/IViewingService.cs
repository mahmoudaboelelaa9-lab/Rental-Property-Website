using Rental_Property_website.DTOs.Viewings;

namespace Rental_Property_website.Services.Interfaces;

public interface IViewingService
{
    Task<int> SyncElapsedViewingsAsync(CancellationToken ct = default);
    Task<ViewingResponseDto> ScheduleAsync(int tenantId, CreateViewingDto dto);
    Task<List<ViewingResponseDto>> GetTenantViewingsAsync(int tenantId, string? status);
    Task<List<ViewingResponseDto>> GetLandlordViewingsAsync(int landlordId, string? status);
    Task<List<ViewingResponseDto>> GetAllForAdminAsync(string? status);
    Task<ViewingResponseDto> UpdateStatusAsync(
        int currentUserId,
        string currentRole,
        int propertyId,
        int tenantId,
        DateOnly viewingDate,
        UpdateViewingStatusDto dto);
}
