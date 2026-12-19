using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Governance;
using Rental_Property_website.Extensions;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Controllers
{
    [ApiController]
    public class PenaltiesController : ControllerBase
    {
        private readonly IPenaltyService _penaltyService;

        public PenaltiesController(IPenaltyService penaltyService)
        {
            _penaltyService = penaltyService;
        }

        [HttpPost("api/admin/penalties")]
        [Authorize(Roles = "Admin")]
        public async Task<ActionResult<PenaltyItemDto>> CreatePenalty(
            [FromBody] CreatePenaltyDto dto,
            CancellationToken ct)
        {
            var adminId = User.GetRequiredUserId();
            var created = await _penaltyService.CreatePenaltyAsync(adminId, dto, ct);

            return Created($"/api/admin/penalties/{created.PenaltyId}", created);
        }

        [HttpGet("api/admin/penalties")]
        [Authorize(Roles = "Admin")]
        public async Task<ActionResult<PagedResult<PenaltyItemDto>>> GetAdminPenalties(
            [FromQuery] string? recipientRole = null,
            [FromQuery] string? type = null,
            [FromQuery] string? source = null,
            [FromQuery] string? search = null,
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 20,
            CancellationToken ct = default)
        {
            var penalties = await _penaltyService.GetAdminPenaltiesAsync(
                recipientRole,
                type,
                source,
                search,
                page,
                pageSize,
                ct);

            return Ok(penalties);
        }

        [HttpGet("api/admin/penalties/tenant-targets/{tenantId:int}")]
        [Authorize(Roles = "Admin")]
        public async Task<ActionResult<TenantPenaltyTargetsDto>> GetTenantPenaltyTargets(
            int tenantId,
            CancellationToken ct)
        {
            var targets = await _penaltyService.GetTenantPenaltyTargetsAsync(tenantId, ct);

            return Ok(targets);
        }

        [HttpGet("api/penalties/mine")]
        [Authorize(Roles = "Tenant,Landlord")]
        public async Task<ActionResult<PagedResult<PenaltyItemDto>>> GetMyPenalties(
            [FromQuery] PaginationParams? pagination = null,
            CancellationToken ct = default)
        {
            var userId = User.GetRequiredUserId();
            var role = User.GetRole();
            var paging = pagination ?? new PaginationParams();
            var penalties = await _penaltyService.GetMyPenaltiesAsync(userId, role, paging, ct);

            return Ok(penalties);
        }
    }
}
