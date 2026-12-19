using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Properties;
using Rental_Property_website.Extensions;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Controllers
{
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
        {
            var landlordId = User.GetRequiredUserId();
            var paging = pagination ?? new PaginationParams();
            var properties = await _propertyService.GetLandlordPropertiesAsync(landlordId, paging, ct);

            return Ok(properties);
        }

        [HttpPost]
        public async Task<ActionResult<PropertyResponseDto>> Create(
            [FromBody] CreatePropertyDto dto,
            CancellationToken ct)
        {
            var landlordId = User.GetRequiredUserId();
            var created = await _propertyService.CreateAsync(landlordId, dto, ct);

            return Created($"/api/properties/{created.PropertyId}", created);
        }

        [HttpPut("{id:int}")]
        public async Task<ActionResult<PropertyResponseDto>> Update(
            int id,
            [FromBody] UpdatePropertyDto dto,
            CancellationToken ct)
        {
            var landlordId = User.GetRequiredUserId();
            var updated = await _propertyService.UpdateAsync(landlordId, id, dto, ct);

            return Ok(updated);
        }

        [HttpPatch("{id:int}/status")]
        public async Task<ActionResult<PropertyResponseDto>> UpdateStatus(
            int id,
            [FromBody] UpdatePropertyStatusDto dto,
            CancellationToken ct)
        {
            var landlordId = User.GetRequiredUserId();
            var updated = await _propertyService.UpdateStatusByLandlordAsync(landlordId, id, dto, ct);

            return Ok(updated);
        }

        [HttpPut("{id:int}/amenities")]
        public async Task<ActionResult<PropertyResponseDto>> UpdateAmenities(
            int id,
            [FromBody] UpdatePropertyAmenitiesDto dto,
            CancellationToken ct)
        {
            var landlordId = User.GetRequiredUserId();
            var updated = await _propertyService.UpdateAmenitiesByLandlordAsync(landlordId, id, dto, ct);

            return Ok(updated);
        }

        [HttpDelete("{id:int}")]
        public async Task<IActionResult> Delete(int id, CancellationToken ct)
        {
            var landlordId = User.GetRequiredUserId();
            var role = User.GetRole();
            await _propertyService.DeleteAsync(landlordId, role, id, ct);

            return Ok(new { message = "Property deleted successfully." });
        }
    }
}
