using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Leases;
using Rental_Property_website.Extensions;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Controllers
{
    [Route("api/leases")]
    [ApiController]
    [Authorize]
    public class LeasesController : ControllerBase
    {
        private readonly ILeaseService _leaseService;

        public LeasesController(ILeaseService leaseService)
        {
            _leaseService = leaseService;
        }

        [HttpGet("mine")]
        [Authorize(Roles = "Tenant,Landlord")]
        public async Task<ActionResult<PagedResult<LeaseSummaryDto>>> GetMyLeases(
            [FromQuery] string? status = null,
            [FromQuery] PaginationParams? pagination = null,
            CancellationToken ct = default)
        {
            var userId = User.GetRequiredUserId();
            var paging = pagination ?? new PaginationParams();
            var leases = await _leaseService.GetMyLeasesAsync(userId, status, paging, ct);

            return Ok(leases);
        }

        [HttpGet("{leaseId:int}")]
        public async Task<ActionResult<LeaseDetailDto>> GetById(int leaseId, CancellationToken ct)
        {
            var userId = User.GetRequiredUserId();
            var role = User.GetRole();
            var lease = await _leaseService.GetByIdAsync(userId, role, leaseId, ct);

            return Ok(lease);
        }

        [HttpGet("{leaseId:int}/occupants")]
        public async Task<ActionResult<List<LeaseOccupantDto>>> GetOccupants(int leaseId, CancellationToken ct)
        {
            var userId = User.GetRequiredUserId();
            var role = User.GetRole();
            var occupants = await _leaseService.GetOccupantsAsync(userId, role, leaseId, ct);

            return Ok(occupants);
        }

        [HttpPost("{leaseId:int}/occupants")]
        [Authorize(Roles = "Tenant,Landlord,Admin")]
        public async Task<ActionResult<LeaseOccupantDto>> AddOccupant(
            int leaseId,
            [FromBody] AddOccupantDto dto,
            CancellationToken ct)
        {
            var userId = User.GetRequiredUserId();
            var role = User.GetRole();
            var created = await _leaseService.AddOccupantAsync(userId, role, leaseId, dto, ct);

            return Created($"/api/leases/{leaseId}/occupants", created);
        }

        [HttpPut("{leaseId:int}/occupants/{occupantNo:int}")]
        [Authorize(Roles = "Tenant,Landlord,Admin")]
        public async Task<ActionResult<LeaseOccupantDto>> UpdateOccupant(
            int leaseId,
            int occupantNo,
            [FromBody] AddOccupantDto dto,
            CancellationToken ct)
        {
            var userId = User.GetRequiredUserId();
            var role = User.GetRole();
            var updated = await _leaseService.UpdateOccupantAsync(userId, role, leaseId, occupantNo, dto, ct);

            return Ok(updated);
        }

        [HttpDelete("{leaseId:int}/occupants/{occupantNo:int}")]
        [Authorize(Roles = "Tenant,Landlord,Admin")]
        public async Task<IActionResult> RemoveOccupant(int leaseId, int occupantNo, CancellationToken ct)
        {
            var userId = User.GetRequiredUserId();
            var role = User.GetRole();
            await _leaseService.RemoveOccupantAsync(userId, role, leaseId, occupantNo, ct);

            return Ok(new { message = "Occupant removed successfully." });
        }

        [HttpPatch("{leaseId:int}/request-termination")]
        [Authorize(Roles = "Tenant,Landlord")]
        public async Task<ActionResult<LeaseDetailDto>> RequestTermination(int leaseId, CancellationToken ct)
        {
            var userId = User.GetRequiredUserId();
            var role = User.GetRole();
            var updated = await _leaseService.RequestTerminationAsync(userId, role, leaseId, ct);

            return Ok(updated);
        }

        [HttpPatch("{leaseId:int}/cancel-termination-request")]
        [Authorize(Roles = "Tenant,Landlord")]
        public async Task<ActionResult<LeaseDetailDto>> CancelTerminationRequest(int leaseId, CancellationToken ct)
        {
            var userId = User.GetRequiredUserId();
            var role = User.GetRole();
            var updated = await _leaseService.CancelTerminationRequestAsync(userId, role, leaseId, ct);

            return Ok(updated);
        }

        [HttpPatch("{leaseId:int}/terminate")]
        [Authorize(Roles = "Admin")]
        public async Task<ActionResult<LeaseDetailDto>> Terminate(int leaseId, CancellationToken ct)
        {
            var adminId = User.GetRequiredUserId();
            var terminated = await _leaseService.TerminateByAdminAsync(adminId, leaseId, ct);

            return Ok(terminated);
        }
    }
}
