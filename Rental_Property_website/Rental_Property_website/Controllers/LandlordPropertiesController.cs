using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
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
    public async Task<ActionResult<List<PropertyResponseDto>>> GetMyProperties()
        => Ok(await _propertyService.GetLandlordPropertiesAsync(User.GetRequiredUserId()));

    [HttpPost]
    public async Task<ActionResult<PropertyResponseDto>> Create([FromBody] CreatePropertyDto dto)
    {
        var created = await _propertyService.CreateAsync(User.GetRequiredUserId(), dto);
        return Created($"/api/properties/{created.PropertyId}", created);
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult<PropertyResponseDto>> Update(int id, [FromBody] UpdatePropertyDto dto)
        => Ok(await _propertyService.UpdateAsync(User.GetRequiredUserId(), id, dto));

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        await _propertyService.DeleteAsync(User.GetRequiredUserId(), User.GetRole(), id);
        return Ok(new { message = "Property deleted successfully." });
    }
}
