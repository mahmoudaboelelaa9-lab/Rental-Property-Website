using Rental_Property_website.DTOs.Amenities;
using Rental_Property_website.DTOs.Common;

namespace Rental_Property_website.Services.Interfaces
{
    public interface IAmenityService
    {
        Task<List<AmenityDto>> GetAllAsync(CancellationToken ct = default);
        Task<PagedResult<AmenityDto>> GetPagedAsync(string? search, PaginationParams pagination, CancellationToken ct = default);
        Task<AmenityDto> CreateAsync(CreateAmenityDto dto, CancellationToken ct = default);
        Task<AmenityDto> UpdateAsync(int id, CreateAmenityDto dto, CancellationToken ct = default);
        Task DeleteAsync(int id, CancellationToken ct = default);
    }
}
