using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Leases;
using Rental_Property_website.Extensions;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Controllers
{
    [Route("api/admin/leases")]
    [ApiController]
    [Authorize(Roles = "Admin")]
    public class AdminLeasesController : ControllerBase
    {
        private readonly ILeaseService _leaseService;

        public AdminLeasesController(ILeaseService leaseService)
        {
            _leaseService = leaseService;
        }

        [HttpGet]
        public async Task<ActionResult<PagedResult<LeaseSummaryDto>>> GetAll(
            [FromQuery] string? status = null,
            [FromQuery] string? district = null,
            [FromQuery] string? q = null,
            [FromQuery] PaginationParams? pagination = null,
            CancellationToken ct = default)
        {
            var paging = pagination ?? new PaginationParams();
            var leases = await _leaseService.GetAllForAdminAsync(status, district, q, paging, ct);

            return Ok(leases);
        }

        [HttpPut("{leaseId:int}")]
        public async Task<ActionResult<UpdateLeaseResponseDto>> Update(
            int leaseId,
            [FromBody] UpdateLeaseDto dto,
            CancellationToken ct)
        {
            var adminId = User.GetRequiredUserId();
            var updated = await _leaseService.UpdateByAdminAsync(adminId, leaseId, dto, ct);

            return Ok(updated);
        }

        [HttpPatch("{leaseId:int}/approve-termination")]
        public async Task<ActionResult<LeaseDetailDto>> ApproveTermination(int leaseId, CancellationToken ct)
        {
            var adminId = User.GetRequiredUserId();
            var updated = await _leaseService.ApproveTerminationAsync(adminId, leaseId, ct);

            return Ok(updated);
        }

        [HttpPatch("{leaseId:int}/reject-termination")]
        public async Task<ActionResult<LeaseDetailDto>> RejectTermination(int leaseId, CancellationToken ct)
        {
            var adminId = User.GetRequiredUserId();
            var updated = await _leaseService.RejectTerminationAsync(adminId, leaseId, ct);

            return Ok(updated);
        }
    }
}
