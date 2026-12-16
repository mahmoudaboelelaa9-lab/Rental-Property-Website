using Rental_Property_website.DTOs.Amenities;

namespace Rental_Property_website.Services.Interfaces;

public interface IAmenityService
{
    Task<List<AmenityDto>> GetAllAsync();
    Task<AmenityDto> CreateAsync(CreateAmenityDto dto);
    Task<AmenityDto> UpdateAsync(int id, CreateAmenityDto dto);
    Task DeleteAsync(int id);
}
