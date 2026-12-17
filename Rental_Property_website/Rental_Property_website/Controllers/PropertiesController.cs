using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Properties;
using Rental_Property_website.Extensions;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Controllers;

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
        => Ok(await _propertyService.GetAvailableAsync(filter, ct));

    [HttpGet("districts")]
    public async Task<ActionResult<List<string>>> GetDistricts(CancellationToken ct)
        => Ok(await _propertyService.GetDistrictsAsync(ct));

    [HttpGet("{id:int}")]
    public async Task<ActionResult<PropertyResponseDto>> GetById(int id, CancellationToken ct)
        => Ok(await _propertyService.GetByIdAsync(id, User.TryGetUserId(), User.GetRole(), ct));
}
