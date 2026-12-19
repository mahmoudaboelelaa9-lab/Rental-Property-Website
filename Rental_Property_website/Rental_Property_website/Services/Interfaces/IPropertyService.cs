using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Properties;

namespace Rental_Property_website.Services.Interfaces
{
    public interface IPropertyService
    {
        Task<PagedResult<PropertyResponseDto>> GetAvailableAsync(PropertyFilterDto filter, CancellationToken ct = default);
        Task<List<string>> GetDistrictsAsync(CancellationToken ct = default);
        Task<PagedResult<PropertyResponseDto>> GetAllForAdminAsync(
            string? status,
            string? search,
            PaginationParams paging,
            CancellationToken ct = default);
        Task<PagedResult<FlaggedPropertyDto>> GetFlaggedForAdminAsync(
            int minComplaints,
            string? status,
            string? district,
            string? search,
            PaginationParams pagination,
            CancellationToken ct = default);
        Task<PagedResult<PropertyResponseDto>> GetLandlordPropertiesAsync(
            int landlordId,
            PaginationParams paging,
            CancellationToken ct = default);
        Task<PropertyResponseDto> GetByIdAsync(
            int id,
            int? callerUserId = null,
            string? callerRole = null,
            CancellationToken ct = default);
        Task<PropertyResponseDto> CreateAsync(int landlordId, CreatePropertyDto dto, CancellationToken ct = default);
        Task<PropertyResponseDto> UpdateAsync(int landlordId, int propertyId, UpdatePropertyDto dto, CancellationToken ct = default);
        Task<PropertyResponseDto> UpdateStatusByLandlordAsync(int landlordId, int propertyId, UpdatePropertyStatusDto dto, CancellationToken ct = default);
        Task<PropertyResponseDto> UpdateAmenitiesByLandlordAsync(int landlordId, int propertyId, UpdatePropertyAmenitiesDto dto, CancellationToken ct = default);
        Task<PropertyResponseDto> UpdateStatusByAdminAsync(int adminId, int propertyId, UpdatePropertyStatusDto dto, CancellationToken ct = default);
        Task<PropertyResponseDto> ApproveByAdminAsync(int adminId, int propertyId, CancellationToken ct = default);
        Task<PropertyResponseDto> RejectByAdminAsync(int adminId, int propertyId, CancellationToken ct = default);
        Task<ForceDelistResponseDto> ForceDelistByAdminAsync(int adminId, int propertyId, string? reason, CancellationToken ct = default);
        Task DeleteAsync(int currentUserId, string currentRole, int propertyId, CancellationToken ct = default);
    }
}
