using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Properties;
using Rental_Property_website.Extensions;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Controllers
{
    [Route("api/properties")]
    [ApiController]
    [AllowAnonymous]
    public class PropertiesController : ControllerBase
    {
        private readonly IPropertyService _propertyService;

        public PropertiesController(IPropertyService propertyService)
        {
            _propertyService = propertyService;
        }

        [HttpGet]
        public async Task<ActionResult<PagedResult<PropertyResponseDto>>> GetAvailable(
            [FromQuery] PropertyFilterDto filter,
            CancellationToken ct)
        {
            var properties = await _propertyService.GetAvailableAsync(filter, ct);

            return Ok(properties);
        }

        [HttpGet("districts")]
        public async Task<ActionResult<List<string>>> GetDistricts(CancellationToken ct)
        {
            var districts = await _propertyService.GetDistrictsAsync(ct);

            return Ok(districts);
        }

        [HttpGet("{id:int}")]
        public async Task<ActionResult<PropertyResponseDto>> GetById(int id, CancellationToken ct)
        {
            var userId = User.TryGetUserId();
            var role = User.GetRole();
            var property = await _propertyService.GetByIdAsync(id, userId, role, ct);

            return Ok(property);
        }
    }
}
