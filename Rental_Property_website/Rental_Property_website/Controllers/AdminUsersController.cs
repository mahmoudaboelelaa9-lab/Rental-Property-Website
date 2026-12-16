using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Rental_Property_website.DTOs.Users;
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
    public async Task<ActionResult<List<UserListItemDto>>> GetAllUsers(
        [FromQuery] string? role,
        [FromQuery] string? search)
        => Ok(await _userService.GetAllUsersAsync(role, search));

    [HttpPost("admin")]
    public async Task<ActionResult<UserListItemDto>> CreateAdmin([FromBody] CreateAdminDto dto)
    {
        var created = await _userService.CreateAdminAsync(dto);
        return Created($"/api/users/{created.UserId}", created);
    }
}
