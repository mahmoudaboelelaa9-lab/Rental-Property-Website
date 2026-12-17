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
        [FromQuery] int pageSize = 25)
        => Ok(await _userService.GetAllUsersAsync(role, status, isBanned, search, page, pageSize));

    [HttpPost("admin")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<UserListItemDto>> CreateAdmin([FromBody] CreateAdminDto dto)
    {
        var created = await _userService.CreateAdminAsync(dto);
        return Created($"/api/users/{created.UserId}", created);
    }

    [HttpGet("me")]
    public async Task<ActionResult<UserProfileDto>> GetMyProfile()
        => Ok(await _userService.GetProfileAsync(User.GetRequiredUserId()));

    [HttpGet("{id:int}")]
    [AllowAnonymous]
    public async Task<ActionResult<UserProfileDto>> GetUserProfile(int id)
        => Ok(await _userService.GetProfileAsync(id));

    [HttpPut("me")]
    public async Task<ActionResult<UserProfileDto>> UpdateMyProfile([FromBody] UpdateProfileDto dto)
        => Ok(await _userService.UpdateMyProfileAsync(User.GetRequiredUserId(), dto));

    [HttpPut("me/password")]
    [EnableRateLimiting(RateLimitPolicies.AuthStrict)]
    public async Task<IActionResult> ChangePassword([FromBody] ChangePasswordDto dto)
    {
        await _userService.ChangePasswordAsync(User.GetRequiredUserId(), dto);
        return Ok(new { message = "Password updated successfully." });
    }
}
