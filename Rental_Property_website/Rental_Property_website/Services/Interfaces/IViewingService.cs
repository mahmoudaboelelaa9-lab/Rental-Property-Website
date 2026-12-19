using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Viewings;

namespace Rental_Property_website.Services.Interfaces
{
    public interface IViewingService
    {
        Task<int> SyncElapsedViewingsAsync(CancellationToken ct = default);
        Task<ViewingResponseDto> ScheduleAsync(int tenantId, CreateViewingDto dto, CancellationToken ct = default);
        Task<PagedResult<ViewingResponseDto>> GetTenantViewingsAsync(
            int tenantId,
            string? status,
            PaginationParams paging,
            CancellationToken ct = default);
        Task<PagedResult<ViewingResponseDto>> GetLandlordViewingsAsync(
            int landlordId,
            string? status,
            int? propertyId,
            PaginationParams paging,
            CancellationToken ct = default);
        Task<PagedResult<ViewingResponseDto>> GetAllForAdminAsync(
            string? status,
            PaginationParams paging,
            CancellationToken ct = default);
        Task<ViewingResponseDto> UpdateStatusAsync(
            int currentUserId,
            string currentRole,
            int propertyId,
            int tenantId,
            DateOnly viewingDate,
            UpdateViewingStatusDto dto,
            CancellationToken ct = default);
    }
}
