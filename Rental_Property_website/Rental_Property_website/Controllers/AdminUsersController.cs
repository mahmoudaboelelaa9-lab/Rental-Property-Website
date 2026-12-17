using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Users;
using Rental_Property_website.Extensions;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Controllers;

[Route("api/admin/users")]
[ApiController]
[Authorize(Roles = "Admin")]
public class AdminUsersController : ControllerBase
{
    private readonly IUserService _userService;

    public AdminUsersController(IUserService userService)
    {
        _userService = userService;
    }

    [HttpGet]
    public async Task<ActionResult<PagedResult<UserListItemDto>>> GetAllUsers(
        [FromQuery] string? role = null,
        [FromQuery] string? status = null,
        [FromQuery] bool? isBanned = null,
        [FromQuery] string? search = null,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 25)
        => Ok(await _userService.GetAllUsersAsync(role, status, isBanned, search, page, pageSize));

    [HttpPost]
    [HttpPost("admin")]
    public async Task<ActionResult<UserListItemDto>> CreateAdminOrLandlord([FromBody] CreateAdminDto dto)
    {
        var created = await _userService.CreateAdminOrLandlordAsync(dto);
        return Created($"/api/users/{created.UserId}", created);
    }

    [HttpPatch("{id:int}/status")]
    public async Task<ActionResult<UserListItemDto>> UpdateUserStatus(
        int id,
        [FromBody] UpdateUserStatusDto dto)
        => Ok(await _userService.UpdateUserStatusAsync(id, User.GetRequiredUserId(), dto));
}
