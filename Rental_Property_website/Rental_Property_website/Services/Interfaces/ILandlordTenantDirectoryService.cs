using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Tenants;

namespace Rental_Property_website.Services.Interfaces
{
    public interface ILandlordTenantDirectoryService
    {
        Task<PagedResult<LandlordTenantDirectoryItemDto>> GetTenantsAsync(
            int landlordId,
            string? filter,
            string? search,
            PaginationParams pagination,
            CancellationToken ct = default);

        Task<LandlordTenantDetailDto> GetTenantDetailAsync(
            int landlordId,
            int tenantId,
            CancellationToken ct = default);
    }
}
