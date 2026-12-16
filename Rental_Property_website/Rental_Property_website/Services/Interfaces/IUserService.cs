using Rental_Property_website.DTOs.Users;

namespace Rental_Property_website.Services.Interfaces;

public interface IUserService
{
    Task<UserProfileDto> GetProfileAsync(int userId);
    Task<UserProfileDto> UpdateMyProfileAsync(int userId, UpdateProfileDto dto);
    Task ChangePasswordAsync(int userId, ChangePasswordDto dto);
    Task<List<UserListItemDto>> GetAllUsersAsync(string? role, string? search);
    Task<UserListItemDto> CreateAdminAsync(CreateAdminDto dto);
}
