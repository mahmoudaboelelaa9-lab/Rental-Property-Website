using Rental_Property_website.DTOs.Properties;

namespace Rental_Property_website.Services.Interfaces;

public interface IPropertyService
{
    Task<List<PropertyResponseDto>> GetAvailableAsync(PropertyFilterDto filter);
    Task<List<PropertyResponseDto>> GetAllForAdminAsync(string? status, string? search);
    Task<List<PropertyResponseDto>> GetLandlordPropertiesAsync(int landlordId);
    Task<PropertyResponseDto> GetByIdAsync(int id);
    Task<PropertyResponseDto> CreateAsync(int landlordId, CreatePropertyDto dto);
    Task<PropertyResponseDto> UpdateAsync(int landlordId, int propertyId, UpdatePropertyDto dto);
    Task<PropertyResponseDto> UpdateStatusByAdminAsync(int adminId, int propertyId, UpdatePropertyStatusDto dto);
    Task DeleteAsync(int currentUserId, string currentRole, int propertyId);
}
