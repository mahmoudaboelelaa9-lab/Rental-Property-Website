using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Rental_Property_website.DTOs.Properties;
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
    public async Task<ActionResult<List<PropertyResponseDto>>> GetAvailable([FromQuery] PropertyFilterDto filter)
        => Ok(await _propertyService.GetAvailableAsync(filter));

    [HttpGet("{id:int}")]
    public async Task<ActionResult<PropertyResponseDto>> GetById(int id)
        => Ok(await _propertyService.GetByIdAsync(id));
}
