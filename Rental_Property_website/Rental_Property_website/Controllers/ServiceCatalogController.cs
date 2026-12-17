using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.ModelBinding;
using Rental_Property_website.DTOs.Marketplace;
using Rental_Property_website.Extensions;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Controllers;

[ApiController]
public class ServiceCatalogController : ControllerBase
{
    private readonly IServiceCatalogService _catalogService;

    public ServiceCatalogController(IServiceCatalogService catalogService)
    {
        _catalogService = catalogService;
    }

    [HttpGet("api/catalog")]
    [Authorize(Roles = "Tenant,Landlord,Admin")]
    public async Task<ActionResult<List<ServicePackageDto>>> GetActiveCatalog(
        [FromQuery] string? category = null,
        [FromQuery] string? q = null)
        => Ok(await _catalogService.GetActiveCatalogAsync(category, q));

    [HttpGet("api/admin/catalog")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<List<ServicePackageDto>>> GetAllAdminCatalog(
        [FromQuery] string? category = null,
        [FromQuery] bool? isActive = null,
        [FromQuery] string? q = null)
        => Ok(await _catalogService.GetAllAdminCatalogAsync(category, isActive, q));

    [HttpPost("api/admin/catalog")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<ServicePackageDto>> CreatePackage([FromBody] CreateServicePackageDto dto)
    {
        var created = await _catalogService.CreatePackageAsync(User.GetRequiredUserId(), dto);
        return Created($"/api/catalog/{created.PackageId}", created);
    }

    [HttpPut("api/admin/catalog/{id:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<ServicePackageDto>> UpdatePackage(int id, [FromBody] UpdateServicePackageDto dto)
        => Ok(await _catalogService.UpdatePackageAsync(id, dto));

    [HttpPatch("api/admin/catalog/{id:int}/toggle")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<ServicePackageDto>> TogglePackage(
        int id,
        [FromBody(EmptyBodyBehavior = EmptyBodyBehavior.Allow)] ToggleServicePackageDto? dto = null)
        => Ok(await _catalogService.TogglePackageAsync(id, dto?.IsActive));
}
