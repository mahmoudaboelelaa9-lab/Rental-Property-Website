using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Properties;
using Rental_Property_website.Extensions;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Controllers;

[Route("api/landlord/properties")]
[ApiController]
[Authorize(Roles = "Landlord")]
public class LandlordPropertiesController : ControllerBase
{
    private readonly IPropertyService _propertyService;

    public LandlordPropertiesController(IPropertyService propertyService)
    {
        _propertyService = propertyService;
    }

    [HttpGet]
    public async Task<ActionResult<PagedResult<PropertyResponseDto>>> GetMyProperties(
        [FromQuery] PaginationParams? pagination = null,
        CancellationToken ct = default)
        => Ok(await _propertyService.GetLandlordPropertiesAsync(
            User.GetRequiredUserId(),
            pagination ?? new PaginationParams(),
            ct));

    [HttpPost]
    public async Task<ActionResult<PropertyResponseDto>> Create([FromBody] CreatePropertyDto dto, CancellationToken ct)
    {
        var created = await _propertyService.CreateAsync(User.GetRequiredUserId(), dto, ct);
        return Created($"/api/properties/{created.PropertyId}", created);
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult<PropertyResponseDto>> Update(int id, [FromBody] UpdatePropertyDto dto, CancellationToken ct)
        => Ok(await _propertyService.UpdateAsync(User.GetRequiredUserId(), id, dto, ct));

    [HttpPatch("{id:int}/status")]
    public async Task<ActionResult<PropertyResponseDto>> UpdateStatus(
        int id,
        [FromBody] UpdatePropertyStatusDto dto,
        CancellationToken ct)
        => Ok(await _propertyService.UpdateStatusByLandlordAsync(User.GetRequiredUserId(), id, dto, ct));

    [HttpPut("{id:int}/amenities")]
    public async Task<ActionResult<PropertyResponseDto>> UpdateAmenities(
        int id,
        [FromBody] UpdatePropertyAmenitiesDto dto,
        CancellationToken ct)
        => Ok(await _propertyService.UpdateAmenitiesByLandlordAsync(User.GetRequiredUserId(), id, dto, ct));

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id, CancellationToken ct)
    {
        await _propertyService.DeleteAsync(User.GetRequiredUserId(), User.GetRole(), id, ct);
        return Ok(new { message = "Property deleted successfully." });
    }
}
