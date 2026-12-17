using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Users;

namespace Rental_Property_website.Services.Interfaces;

public interface IUserService
{
    Task<UserProfileDto> GetProfileAsync(int userId);
    Task<UserProfileDto> UpdateMyProfileAsync(int userId, UpdateProfileDto dto);
    Task ChangePasswordAsync(int userId, ChangePasswordDto dto);
    Task<PagedResult<UserListItemDto>> GetAllUsersAsync(
        string? role = null,
        string? status = null,
        bool? isBanned = null,
        string? search = null,
        int page = 1,
        int pageSize = 25);
    Task<UserListItemDto> CreateAdminOrLandlordAsync(CreateAdminDto dto);
    Task<UserListItemDto> UpdateUserStatusAsync(int targetUserId, int actingAdminId, UpdateUserStatusDto dto);
}
