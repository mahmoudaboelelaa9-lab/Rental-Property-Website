using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Users;
using Rental_Property_website.Extensions;
using Rental_Property_website.Security;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Controllers
{
    [Route("api/users")]
    [ApiController]
    [Authorize]
    public class UsersController : ControllerBase
    {
        private readonly IUserService _userService;

        public UsersController(IUserService userService)
        {
            _userService = userService;
        }

        [HttpGet]
        [Authorize(Roles = "Admin")]
        public async Task<ActionResult<PagedResult<UserListItemDto>>> GetAllUsers(
            [FromQuery] string? role = null,
            [FromQuery] string? status = null,
            [FromQuery] bool? isBanned = null,
            [FromQuery] string? search = null,
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 25,
            CancellationToken ct = default)
        {
            var users = await _userService.GetAllUsersAsync(
                role,
                status,
                isBanned,
                search,
                page,
                pageSize,
                ct);

            return Ok(users);
        }

        [HttpPost("admin")]
        [Authorize(Roles = "Admin")]
        public async Task<ActionResult<UserListItemDto>> CreateAdmin([FromBody] CreateAdminDto dto, CancellationToken ct)
        {
            var created = await _userService.CreateAdminAsync(dto, ct);

            return Created($"/api/users/{created.UserId}", created);
        }

        [HttpGet("me")]
        public async Task<ActionResult<UserProfileDto>> GetMyProfile(CancellationToken ct)
        {
            var userId = User.GetRequiredUserId();
            var role = User.GetRole();
            var profile = await _userService.GetProfileAsync(userId, userId, role, ct);

            return Ok(profile);
        }

        [HttpGet("{id:int}")]
        [AllowAnonymous]
        public async Task<ActionResult<UserProfileDto>> GetUserProfile(int id, CancellationToken ct)
        {
            var currentUserId = User.TryGetUserId();
            var role = User.GetRole();
            var profile = await _userService.GetProfileAsync(id, currentUserId, role, ct);

            return Ok(profile);
        }

        [HttpPut("me")]
        public async Task<ActionResult<UserProfileDto>> UpdateMyProfile(
            [FromBody] UpdateProfileDto dto,
            CancellationToken ct)
        {
            var userId = User.GetRequiredUserId();
            var updated = await _userService.UpdateMyProfileAsync(userId, dto, ct);

            return Ok(updated);
        }

        [HttpPut("me/password")]
        [EnableRateLimiting(RateLimitPolicies.AuthStrict)]
        public async Task<IActionResult> ChangePassword([FromBody] ChangePasswordDto dto, CancellationToken ct)
        {
            var userId = User.GetRequiredUserId();
            await _userService.ChangePasswordAsync(userId, dto, ct);

            return Ok(new { message = "Password updated successfully." });
        }
    }
}
