using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Rental_Property_website.DTOs.Amenities;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Controllers
{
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
        public async Task<ActionResult<List<AmenityDto>>> GetAll(CancellationToken ct)
        {
            var amenities = await _amenityService.GetAllAsync(ct);

            return Ok(amenities);
        }

        [HttpGet("/api/admin/amenities")]
        [Authorize(Roles = "Admin")]
        public async Task<ActionResult<PagedResult<AmenityDto>>> GetAdminPaged(
            [FromQuery] string? search,
            [FromQuery] PaginationParams pagination,
            CancellationToken ct)
        {
            var amenities = await _amenityService.GetPagedAsync(search, pagination, ct);

            return Ok(amenities);
        }

        [HttpPost]
        [HttpPost("/api/admin/amenities")]
        [Authorize(Roles = "Admin")]
        public async Task<ActionResult<AmenityDto>> Create([FromBody] CreateAmenityDto dto, CancellationToken ct)
        {
            var created = await _amenityService.CreateAsync(dto, ct);

            return Created($"/api/amenities/{created.AmenityId}", created);
        }

        [HttpPut("{id:int}")]
        [HttpPut("/api/admin/amenities/{id:int}")]
        [Authorize(Roles = "Admin")]
        public async Task<ActionResult<AmenityDto>> Update(int id, [FromBody] CreateAmenityDto dto, CancellationToken ct)
        {
            var updated = await _amenityService.UpdateAsync(id, dto, ct);

            return Ok(updated);
        }

        [HttpDelete("{id:int}")]
        [HttpDelete("/api/admin/amenities/{id:int}")]
        [Authorize(Roles = "Admin")]
        public async Task<IActionResult> Delete(int id, CancellationToken ct)
        {
            await _amenityService.DeleteAsync(id, ct);

            return Ok(new { message = "Amenity deleted successfully." });
        }
    }
}
