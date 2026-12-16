using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Rental_Property_website.DTOs.Amenities;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Controllers;

[Route("api/amenities")]
[ApiController]
public class AmenitiesController : ControllerBase
{
    private readonly IAmenityService _amenityService;

    public AmenitiesController(IAmenityService amenityService)
    {
        _amenityService = amenityService;
    }

    [HttpGet]
    [AllowAnonymous]
    public async Task<ActionResult<List<AmenityDto>>> GetAll()
        => Ok(await _amenityService.GetAllAsync());

    [HttpPost]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<AmenityDto>> Create([FromBody] CreateAmenityDto dto)
    {
        var created = await _amenityService.CreateAsync(dto);
        return Created($"/api/amenities/{created.AmenityId}", created);
    }

    [HttpPut("{id:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<AmenityDto>> Update(int id, [FromBody] CreateAmenityDto dto)
        => Ok(await _amenityService.UpdateAsync(id, dto));

    [HttpDelete("{id:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> Delete(int id)
    {
        await _amenityService.DeleteAsync(id);
        return Ok(new { message = "Amenity deleted successfully." });
    }
}
