using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Properties;
using Rental_Property_website.Extensions;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Controllers;

[Route("api/admin/properties")]
[ApiController]
[Authorize(Roles = "Admin")]
public class AdminPropertiesController : ControllerBase
{
    private readonly IPropertyService _propertyService;

    public AdminPropertiesController(IPropertyService propertyService)
    {
        _propertyService = propertyService;
    }

    [HttpGet]
    public async Task<ActionResult<PagedResult<PropertyResponseDto>>> GetAll(
        [FromQuery] string? status = null,
        [FromQuery] string? search = null,
        [FromQuery] PaginationParams? pagination = null,
        CancellationToken ct = default)
        => Ok(await _propertyService.GetAllForAdminAsync(status, search, pagination ?? new PaginationParams(), ct));

    [HttpGet("flagged")]
    public async Task<ActionResult<PagedResult<FlaggedPropertyDto>>> GetFlagged(
        [FromQuery] int minComplaints = 1,
        [FromQuery] string? status = null,
        [FromQuery] string? district = null,
        [FromQuery] string? search = null,
        [FromQuery] PaginationParams? pagination = null,
        CancellationToken ct = default)
        => Ok(await _propertyService.GetFlaggedForAdminAsync(
            minComplaints,
            status,
            district,
            search,
            pagination ?? new PaginationParams(),
            ct));

    [HttpPatch("{id:int}/status")]
    public async Task<ActionResult<PropertyResponseDto>> UpdateStatus(
        int id,
        [FromBody] UpdatePropertyStatusDto dto,
        CancellationToken ct)
        => Ok(await _propertyService.UpdateStatusByAdminAsync(User.GetRequiredUserId(), id, dto, ct));

    [HttpPatch("{id:int}/approve")]
    public async Task<ActionResult<PropertyResponseDto>> Approve(int id, CancellationToken ct)
        => Ok(await _propertyService.ApproveByAdminAsync(User.GetRequiredUserId(), id, ct));

    [HttpPatch("{id:int}/reject")]
    public async Task<ActionResult<PropertyResponseDto>> Reject(int id, CancellationToken ct)
        => Ok(await _propertyService.RejectByAdminAsync(User.GetRequiredUserId(), id, ct));

    [HttpPatch("{id:int}/force-delist")]
    public async Task<ActionResult<ForceDelistResponseDto>> ForceDelist(
        int id,
        [FromBody] ForceDelistPropertyDto? dto,
        CancellationToken ct)
        => Ok(await _propertyService.ForceDelistByAdminAsync(User.GetRequiredUserId(), id, dto?.Reason, ct));

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id, CancellationToken ct)
    {
        await _propertyService.DeleteAsync(User.GetRequiredUserId(), User.GetRole(), id, ct);
        return Ok(new { message = "Property deleted successfully." });
    }
}
