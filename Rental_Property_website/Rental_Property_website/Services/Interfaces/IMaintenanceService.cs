using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Maintenance;

namespace Rental_Property_website.Services.Interfaces
{
    public interface IMaintenanceService
    {
        Task<List<MaintenanceLeaseOptionDto>> GetTenantActiveLeasesAsync(int tenantId, CancellationToken ct = default);
        Task<MaintenanceRequestDetailDto> CreateRequestAsync(int tenantId, CreateMaintenanceRequestDto dto, CancellationToken ct = default);
        Task<PagedResult<MaintenanceRequestDto>> GetTenantRequestsAsync(int tenantId, string? status, string? search, PaginationParams paging, CancellationToken ct = default);
        Task<PagedResult<MaintenanceRequestDto>> GetLandlordRequestsAsync(int landlordId, string? status, int? propertyId, string? search, PaginationParams paging, CancellationToken ct = default);
        Task<PagedResult<MaintenanceRequestDto>> GetAdminRequestsAsync(string? status, string? district, string? search, PaginationParams paging, CancellationToken ct = default);
        Task<MaintenanceRequestDetailDto> GetRequestDetailAsync(int reqId, int callerUserId, string callerRole, CancellationToken ct = default);
        Task<List<LinkableServiceOrderOptionDto>> GetLinkableServiceOrdersAsync(int landlordId, int? reqId, CancellationToken ct = default);
        Task<MaintenanceRequestDetailDto> StartWorkAsync(int landlordId, int reqId, StartMaintenanceDto dto, CancellationToken ct = default);
        Task<MaintenanceRequestDetailDto> UpdateByLandlordAsync(int landlordId, int reqId, UpdateMaintenanceDto dto, CancellationToken ct = default);
        Task<MaintenanceResolveResponseDto> ResolveInternalAsync(int landlordId, int reqId, ResolveMaintenanceInternalDto dto, CancellationToken ct = default);
        Task<MaintenanceResolveResponseDto> ResolveExternalAsync(int landlordId, int reqId, ResolveMaintenanceExternalDto dto, CancellationToken ct = default);
        Task<MaintenanceRequestDetailDto> CloseRequestAsync(int tenantId, int reqId, CancellationToken ct = default);
    }
}
