using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.ModelBinding;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Marketplace;
using Rental_Property_website.Extensions;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Controllers
{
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
        public async Task<ActionResult<PagedResult<ServicePackageDto>>> GetActiveCatalog(
            [FromQuery] string? category = null,
            [FromQuery] string? q = null,
            [FromQuery] PaginationParams? pagination = null,
            CancellationToken ct = default)
        {
            var paging = pagination ?? new PaginationParams();
            var catalog = await _catalogService.GetActiveCatalogAsync(category, q, paging, ct);

            return Ok(catalog);
        }

        [HttpGet("api/admin/catalog")]
        [Authorize(Roles = "Admin")]
        public async Task<ActionResult<PagedResult<ServicePackageDto>>> GetAllAdminCatalog(
            [FromQuery] string? category = null,
            [FromQuery] bool? isActive = null,
            [FromQuery] string? q = null,
            [FromQuery] PaginationParams? pagination = null,
            CancellationToken ct = default)
        {
            var paging = pagination ?? new PaginationParams();
            var catalog = await _catalogService.GetAllAdminCatalogAsync(category, isActive, q, paging, ct);

            return Ok(catalog);
        }

        [HttpPost("api/admin/catalog")]
        [Authorize(Roles = "Admin")]
        public async Task<ActionResult<ServicePackageDto>> CreatePackage(
            [FromBody] CreateServicePackageDto dto,
            CancellationToken ct)
        {
            var adminId = User.GetRequiredUserId();
            var created = await _catalogService.CreatePackageAsync(adminId, dto, ct);

            return Created($"/api/catalog/{created.PackageId}", created);
        }

        [HttpPut("api/admin/catalog/{id:int}")]
        [Authorize(Roles = "Admin")]
        public async Task<ActionResult<ServicePackageDto>> UpdatePackage(
            int id,
            [FromBody] UpdateServicePackageDto dto,
            CancellationToken ct)
        {
            var updated = await _catalogService.UpdatePackageAsync(id, dto, ct);

            return Ok(updated);
        }

        [HttpPatch("api/admin/catalog/{id:int}/toggle")]
        [Authorize(Roles = "Admin")]
        public async Task<ActionResult<ServicePackageDto>> TogglePackage(
            int id,
            [FromBody(EmptyBodyBehavior = EmptyBodyBehavior.Allow)] ToggleServicePackageDto? dto = null,
            CancellationToken ct = default)
        {
            var isActive = dto?.IsActive;
            var updated = await _catalogService.TogglePackageAsync(id, isActive, ct);

            return Ok(updated);
        }
    }
}
