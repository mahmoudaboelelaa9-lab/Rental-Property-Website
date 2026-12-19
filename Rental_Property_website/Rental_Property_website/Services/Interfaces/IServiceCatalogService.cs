using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Marketplace;

namespace Rental_Property_website.Services.Interfaces
{
    public interface IServiceCatalogService
    {
        Task<PagedResult<ServicePackageDto>> GetActiveCatalogAsync(
            string? category,
            string? q,
            PaginationParams paging,
            CancellationToken ct = default);
        Task<PagedResult<ServicePackageDto>> GetAllAdminCatalogAsync(
            string? category,
            bool? isActive,
            string? q,
            PaginationParams paging,
            CancellationToken ct = default);
        Task<ServicePackageDto> CreatePackageAsync(int adminId, CreateServicePackageDto dto, CancellationToken ct = default);
        Task<ServicePackageDto> UpdatePackageAsync(int packageId, UpdateServicePackageDto dto, CancellationToken ct = default);
        Task<ServicePackageDto> TogglePackageAsync(int packageId, bool? isActive = null, CancellationToken ct = default);
    }
}
