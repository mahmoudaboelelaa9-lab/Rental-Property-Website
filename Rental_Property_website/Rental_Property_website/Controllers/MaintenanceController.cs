using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Maintenance;
using Rental_Property_website.Extensions;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Controllers;

[ApiController]
public class MaintenanceController : ControllerBase
{
    private readonly IMaintenanceService _maintenanceService;

    public MaintenanceController(IMaintenanceService maintenanceService)
    {
        _maintenanceService = maintenanceService;
    }

    [HttpGet("api/maintenance/my-leases")]
    [Authorize(Roles = "Tenant")]
    public async Task<ActionResult<List<MaintenanceLeaseOptionDto>>> GetMyActiveLeases(
        CancellationToken cancellationToken)
        => Ok(await _maintenanceService.GetTenantActiveLeasesAsync(User.GetRequiredUserId(), cancellationToken));

    [HttpPost("api/maintenance")]
    [Authorize(Roles = "Tenant")]
    public async Task<ActionResult<MaintenanceRequestDetailDto>> CreateRequest(
        [FromBody] CreateMaintenanceRequestDto dto,
        CancellationToken cancellationToken)
    {
        var created = await _maintenanceService.CreateRequestAsync(User.GetRequiredUserId(), dto, cancellationToken);
        return CreatedAtAction(nameof(GetDetail), new { id = created.ReqId }, created);
    }

    [HttpGet("api/maintenance/mine")]
    [Authorize(Roles = "Tenant")]
    public async Task<ActionResult<PagedResult<MaintenanceRequestDto>>> GetMyRequests(
        [FromQuery] string? status,
        [FromQuery] string? search,
        [FromQuery] PaginationParams paging,
        CancellationToken cancellationToken)
        => Ok(await _maintenanceService.GetTenantRequestsAsync(
            User.GetRequiredUserId(), status, search, paging, cancellationToken));

    [HttpGet("api/maintenance/{id:int}")]
    [Authorize(Roles = "Tenant,Landlord,Admin")]
    public async Task<ActionResult<MaintenanceRequestDetailDto>> GetDetail(
        int id,
        CancellationToken cancellationToken)
        => Ok(await _maintenanceService.GetRequestDetailAsync(
            id, User.GetRequiredUserId(), User.GetRole(), cancellationToken));

    [HttpPatch("api/maintenance/{id:int}/close")]
    [Authorize(Roles = "Tenant")]
    public async Task<ActionResult<MaintenanceRequestDetailDto>> CloseRequest(
        int id,
        CancellationToken cancellationToken)
        => Ok(await _maintenanceService.CloseRequestAsync(User.GetRequiredUserId(), id, cancellationToken));

    [HttpGet("api/landlord/maintenance")]
    [Authorize(Roles = "Landlord")]
    public async Task<ActionResult<PagedResult<MaintenanceRequestDto>>> GetLandlordRequests(
        [FromQuery] string? status,
        [FromQuery] int? propertyId,
        [FromQuery] string? search,
        [FromQuery] PaginationParams paging,
        CancellationToken cancellationToken)
        => Ok(await _maintenanceService.GetLandlordRequestsAsync(
            User.GetRequiredUserId(), status, propertyId, search, paging, cancellationToken));

    [HttpGet("api/landlord/maintenance/service-orders")]
    [Authorize(Roles = "Landlord")]
    public async Task<ActionResult<List<LinkableServiceOrderOptionDto>>> GetLinkableServiceOrders(
        [FromQuery] int? reqId,
        CancellationToken cancellationToken)
        => Ok(await _maintenanceService.GetLinkableServiceOrdersAsync(
            User.GetRequiredUserId(), reqId, cancellationToken));

    [HttpPatch("api/landlord/maintenance/{id:int}/start")]
    [Authorize(Roles = "Landlord")]
    public async Task<ActionResult<MaintenanceRequestDetailDto>> StartWork(
        int id,
        [FromBody] StartMaintenanceDto dto,
        CancellationToken cancellationToken)
        => Ok(await _maintenanceService.StartWorkAsync(User.GetRequiredUserId(), id, dto, cancellationToken));

    [HttpPatch("api/landlord/maintenance/{id:int}")]
    [Authorize(Roles = "Landlord")]
    public async Task<ActionResult<MaintenanceRequestDetailDto>> UpdateByLandlord(
        int id,
        [FromBody] UpdateMaintenanceDto dto,
        CancellationToken cancellationToken)
        => Ok(await _maintenanceService.UpdateByLandlordAsync(User.GetRequiredUserId(), id, dto, cancellationToken));

    [HttpPost("api/landlord/maintenance/{id:int}/resolve-internal")]
    [Authorize(Roles = "Landlord")]
    public async Task<ActionResult<MaintenanceResolveResponseDto>> ResolveInternal(
        int id,
        [FromBody] ResolveMaintenanceInternalDto dto,
        CancellationToken cancellationToken)
        => Ok(await _maintenanceService.ResolveInternalAsync(User.GetRequiredUserId(), id, dto, cancellationToken));

    [HttpPost("api/landlord/maintenance/{id:int}/resolve-external")]
    [Authorize(Roles = "Landlord")]
    public async Task<ActionResult<MaintenanceResolveResponseDto>> ResolveExternal(
        int id,
        [FromBody] ResolveMaintenanceExternalDto dto,
        CancellationToken cancellationToken)
        => Ok(await _maintenanceService.ResolveExternalAsync(User.GetRequiredUserId(), id, dto, cancellationToken));

    [HttpGet("api/admin/maintenance")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<PagedResult<MaintenanceRequestDto>>> GetAdminRequests(
        [FromQuery] string? status,
        [FromQuery] string? district,
        [FromQuery] string? search,
        [FromQuery] PaginationParams paging,
        CancellationToken cancellationToken)
        => Ok(await _maintenanceService.GetAdminRequestsAsync(
            status, district, search, paging, cancellationToken));
}
