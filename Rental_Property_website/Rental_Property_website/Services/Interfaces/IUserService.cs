using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Users;

namespace Rental_Property_website.Services.Interfaces
{
    public interface IUserService
    {
        Task<UserProfileDto> GetProfileAsync(
            int userId,
            int? callerUserId = null,
            string? callerRole = null,
            CancellationToken ct = default);
        Task<UserProfileDto> UpdateMyProfileAsync(int userId, UpdateProfileDto dto, CancellationToken ct = default);
        Task ChangePasswordAsync(int userId, ChangePasswordDto dto, CancellationToken ct = default);
        Task<PagedResult<UserListItemDto>> GetAllUsersAsync(
            string? role = null,
            string? status = null,
            bool? isBanned = null,
            string? search = null,
            int page = 1,
            int pageSize = 25,
            CancellationToken ct = default);
        Task<UserListItemDto> CreateAdminAsync(CreateAdminDto dto, CancellationToken ct = default);
        Task<UserListItemDto> UpdateUserStatusAsync(int targetUserId, int actingAdminId, UpdateUserStatusDto dto, CancellationToken ct = default);
    }
}
