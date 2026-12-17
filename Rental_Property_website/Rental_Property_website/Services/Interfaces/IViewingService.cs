using Rental_Property_website.DTOs.Viewings;

namespace Rental_Property_website.Services.Interfaces;

public interface IViewingService
{
    Task<int> SyncElapsedViewingsAsync(CancellationToken ct = default);
    Task<ViewingResponseDto> ScheduleAsync(int tenantId, CreateViewingDto dto, CancellationToken ct = default);
    Task<List<ViewingResponseDto>> GetTenantViewingsAsync(int tenantId, string? status, CancellationToken ct = default);
    Task<List<ViewingResponseDto>> GetLandlordViewingsAsync(
        int landlordId,
        string? status,
        int? propertyId = null,
        CancellationToken ct = default);
    Task<List<ViewingResponseDto>> GetAllForAdminAsync(string? status, CancellationToken ct = default);
    Task<ViewingResponseDto> UpdateStatusAsync(
        int currentUserId,
        string currentRole,
        int propertyId,
        int tenantId,
        DateOnly viewingDate,
        UpdateViewingStatusDto dto,
        CancellationToken ct = default);
}
