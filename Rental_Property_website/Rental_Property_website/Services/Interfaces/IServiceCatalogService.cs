using Rental_Property_website.DTOs.Marketplace;

namespace Rental_Property_website.Services.Interfaces;

public interface IServiceCatalogService
{
    Task<List<ServicePackageDto>> GetActiveCatalogAsync(string? category = null, string? q = null);
    Task<List<ServicePackageDto>> GetAllAdminCatalogAsync(string? category = null, bool? isActive = null, string? q = null);
    Task<ServicePackageDto> CreatePackageAsync(int adminId, CreateServicePackageDto dto);
    Task<ServicePackageDto> UpdatePackageAsync(int packageId, UpdateServicePackageDto dto);
    Task<ServicePackageDto> TogglePackageAsync(int packageId, bool? isActive = null);
}
