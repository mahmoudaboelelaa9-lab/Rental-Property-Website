using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Governance;
using Rental_Property_website.Extensions;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Controllers;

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
    public async Task<ActionResult<PenaltyItemDto>> CreatePenalty([FromBody] CreatePenaltyDto dto, CancellationToken ct)
    {
        var created = await _penaltyService.CreatePenaltyAsync(User.GetRequiredUserId(), dto, ct);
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
        => Ok(await _penaltyService.GetAdminPenaltiesAsync(recipientRole, type, source, search, page, pageSize, ct));

    [HttpGet("api/admin/penalties/tenant-targets/{tenantId:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<TenantPenaltyTargetsDto>> GetTenantPenaltyTargets(int tenantId, CancellationToken ct)
        => Ok(await _penaltyService.GetTenantPenaltyTargetsAsync(tenantId, ct));

    [HttpGet("api/penalties/mine")]
    [Authorize(Roles = "Tenant,Landlord")]
    public async Task<ActionResult<PagedResult<PenaltyItemDto>>> GetMyPenalties(
        [FromQuery] PaginationParams? pagination = null,
        CancellationToken ct = default)
        => Ok(await _penaltyService.GetMyPenaltiesAsync(
            User.GetRequiredUserId(),
            User.GetRole(),
            pagination ?? new PaginationParams(),
            ct));
}
