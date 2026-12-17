using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Tenants;
using Rental_Property_website.Extensions;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Controllers;

[Route("api/landlord/tenants")]
[ApiController]
[Authorize(Roles = "Landlord")]
public class LandlordTenantsController : ControllerBase
{
    private readonly ILandlordTenantDirectoryService _tenantDirectoryService;

    public LandlordTenantsController(ILandlordTenantDirectoryService tenantDirectoryService)
    {
        _tenantDirectoryService = tenantDirectoryService;
    }

    [HttpGet]
    public async Task<ActionResult<PagedResult<LandlordTenantDirectoryItemDto>>> GetTenants(
        [FromQuery] string? filter = "all",
        [FromQuery] string? search = null,
        [FromQuery] PaginationParams? pagination = null,
        CancellationToken ct = default)
        => Ok(await _tenantDirectoryService.GetTenantsAsync(
            User.GetRequiredUserId(), filter, search, pagination ?? new PaginationParams(), ct));

    [HttpGet("{tenantId:int}")]
    public async Task<ActionResult<LandlordTenantDetailDto>> GetTenantDetail(int tenantId, CancellationToken ct)
        => Ok(await _tenantDirectoryService.GetTenantDetailAsync(User.GetRequiredUserId(), tenantId, ct));
}
