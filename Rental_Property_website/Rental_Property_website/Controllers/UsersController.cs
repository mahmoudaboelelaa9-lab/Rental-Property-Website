using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Users;
using Rental_Property_website.Extensions;
using Rental_Property_website.Security;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Controllers;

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
        => Ok(await _userService.GetAllUsersAsync(role, status, isBanned, search, page, pageSize, ct));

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
        return Ok(await _userService.GetProfileAsync(userId, userId, User.GetRole(), ct));
    }

    [HttpGet("{id:int}")]
    [AllowAnonymous]
    public async Task<ActionResult<UserProfileDto>> GetUserProfile(int id, CancellationToken ct)
        => Ok(await _userService.GetProfileAsync(id, User.TryGetUserId(), User.GetRole(), ct));

    [HttpPut("me")]
    public async Task<ActionResult<UserProfileDto>> UpdateMyProfile([FromBody] UpdateProfileDto dto, CancellationToken ct)
        => Ok(await _userService.UpdateMyProfileAsync(User.GetRequiredUserId(), dto, ct));

    [HttpPut("me/password")]
    [EnableRateLimiting(RateLimitPolicies.AuthStrict)]
    public async Task<IActionResult> ChangePassword([FromBody] ChangePasswordDto dto, CancellationToken ct)
    {
        await _userService.ChangePasswordAsync(User.GetRequiredUserId(), dto, ct);
        return Ok(new { message = "Password updated successfully." });
    }
}
