using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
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
    public async Task<ActionResult<List<PropertyResponseDto>>> GetAll(
        [FromQuery] string? status,
        [FromQuery] string? search)
        => Ok(await _propertyService.GetAllForAdminAsync(status, search));

    [HttpPatch("{id:int}/status")]
    public async Task<ActionResult<PropertyResponseDto>> UpdateStatus(int id, [FromBody] UpdatePropertyStatusDto dto)
        => Ok(await _propertyService.UpdateStatusByAdminAsync(User.GetRequiredUserId(), id, dto));

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        await _propertyService.DeleteAsync(User.GetRequiredUserId(), User.GetRole(), id);
        return Ok(new { message = "Property deleted successfully." });
    }
}
