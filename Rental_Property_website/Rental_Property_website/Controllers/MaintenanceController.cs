using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Maintenance;
using Rental_Property_website.Extensions;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Controllers
{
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
        {
            var tenantId = User.GetRequiredUserId();
            var leases = await _maintenanceService.GetTenantActiveLeasesAsync(tenantId, cancellationToken);

            return Ok(leases);
        }

        [HttpPost("api/maintenance")]
        [Authorize(Roles = "Tenant")]
        public async Task<ActionResult<MaintenanceRequestDetailDto>> CreateRequest(
            [FromBody] CreateMaintenanceRequestDto dto,
            CancellationToken cancellationToken)
        {
            var tenantId = User.GetRequiredUserId();
            var created = await _maintenanceService.CreateRequestAsync(tenantId, dto, cancellationToken);

            return CreatedAtAction(nameof(GetDetail), new { id = created.ReqId }, created);
        }

        [HttpGet("api/maintenance/mine")]
        [Authorize(Roles = "Tenant")]
        public async Task<ActionResult<PagedResult<MaintenanceRequestDto>>> GetMyRequests(
            [FromQuery] string? status,
            [FromQuery] string? search,
            [FromQuery] PaginationParams paging,
            CancellationToken cancellationToken)
        {
            var tenantId = User.GetRequiredUserId();
            var requests = await _maintenanceService.GetTenantRequestsAsync(
                tenantId,
                status,
                search,
                paging,
                cancellationToken);

            return Ok(requests);
        }

        [HttpGet("api/maintenance/{id:int}")]
        [Authorize(Roles = "Tenant,Landlord,Admin")]
        public async Task<ActionResult<MaintenanceRequestDetailDto>> GetDetail(
            int id,
            CancellationToken cancellationToken)
        {
            var userId = User.GetRequiredUserId();
            var role = User.GetRole();
            var detail = await _maintenanceService.GetRequestDetailAsync(id, userId, role, cancellationToken);

            return Ok(detail);
        }

        [HttpPatch("api/maintenance/{id:int}/close")]
        [Authorize(Roles = "Tenant")]
        public async Task<ActionResult<MaintenanceRequestDetailDto>> CloseRequest(
            int id,
            CancellationToken cancellationToken)
        {
            var tenantId = User.GetRequiredUserId();
            var closed = await _maintenanceService.CloseRequestAsync(tenantId, id, cancellationToken);

            return Ok(closed);
        }

        [HttpGet("api/landlord/maintenance")]
        [Authorize(Roles = "Landlord")]
        public async Task<ActionResult<PagedResult<MaintenanceRequestDto>>> GetLandlordRequests(
            [FromQuery] string? status,
            [FromQuery] int? propertyId,
            [FromQuery] string? search,
            [FromQuery] PaginationParams paging,
            CancellationToken cancellationToken)
        {
            var landlordId = User.GetRequiredUserId();
            var requests = await _maintenanceService.GetLandlordRequestsAsync(
                landlordId,
                status,
                propertyId,
                search,
                paging,
                cancellationToken);

            return Ok(requests);
        }

        [HttpGet("api/landlord/maintenance/service-orders")]
        [Authorize(Roles = "Landlord")]
        public async Task<ActionResult<List<LinkableServiceOrderOptionDto>>> GetLinkableServiceOrders(
            [FromQuery] int? reqId,
            CancellationToken cancellationToken)
        {
            var landlordId = User.GetRequiredUserId();
            var orders = await _maintenanceService.GetLinkableServiceOrdersAsync(landlordId, reqId, cancellationToken);

            return Ok(orders);
        }

        [HttpPatch("api/landlord/maintenance/{id:int}/start")]
        [Authorize(Roles = "Landlord")]
        public async Task<ActionResult<MaintenanceRequestDetailDto>> StartWork(
            int id,
            [FromBody] StartMaintenanceDto dto,
            CancellationToken cancellationToken)
        {
            var landlordId = User.GetRequiredUserId();
            var updated = await _maintenanceService.StartWorkAsync(landlordId, id, dto, cancellationToken);

            return Ok(updated);
        }

        [HttpPatch("api/landlord/maintenance/{id:int}")]
        [Authorize(Roles = "Landlord")]
        public async Task<ActionResult<MaintenanceRequestDetailDto>> UpdateByLandlord(
            int id,
            [FromBody] UpdateMaintenanceDto dto,
            CancellationToken cancellationToken)
        {
            var landlordId = User.GetRequiredUserId();
            var updated = await _maintenanceService.UpdateByLandlordAsync(landlordId, id, dto, cancellationToken);

            return Ok(updated);
        }

        [HttpPost("api/landlord/maintenance/{id:int}/resolve-internal")]
        [Authorize(Roles = "Landlord")]
        public async Task<ActionResult<MaintenanceResolveResponseDto>> ResolveInternal(
            int id,
            [FromBody] ResolveMaintenanceInternalDto dto,
            CancellationToken cancellationToken)
        {
            var landlordId = User.GetRequiredUserId();
            var resolved = await _maintenanceService.ResolveInternalAsync(landlordId, id, dto, cancellationToken);

            return Ok(resolved);
        }

        [HttpPost("api/landlord/maintenance/{id:int}/resolve-external")]
        [Authorize(Roles = "Landlord")]
        public async Task<ActionResult<MaintenanceResolveResponseDto>> ResolveExternal(
            int id,
            [FromBody] ResolveMaintenanceExternalDto dto,
            CancellationToken cancellationToken)
        {
            var landlordId = User.GetRequiredUserId();
            var resolved = await _maintenanceService.ResolveExternalAsync(landlordId, id, dto, cancellationToken);

            return Ok(resolved);
        }

        [HttpGet("api/admin/maintenance")]
        [Authorize(Roles = "Admin")]
        public async Task<ActionResult<PagedResult<MaintenanceRequestDto>>> GetAdminRequests(
            [FromQuery] string? status,
            [FromQuery] string? district,
            [FromQuery] string? search,
            [FromQuery] PaginationParams paging,
            CancellationToken cancellationToken)
        {
            var requests = await _maintenanceService.GetAdminRequestsAsync(
                status,
                district,
                search,
                paging,
                cancellationToken);

            return Ok(requests);
        }
    }
}
