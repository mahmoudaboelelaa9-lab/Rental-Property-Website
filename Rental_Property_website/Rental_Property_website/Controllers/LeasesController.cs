using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Leases;
using Rental_Property_website.Extensions;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Controllers;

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
        => Ok(await _leaseService.GetMyLeasesAsync(
            User.GetRequiredUserId(),
            status,
            pagination ?? new PaginationParams(),
            ct));

    [HttpGet("{leaseId:int}")]
    public async Task<ActionResult<LeaseDetailDto>> GetById(int leaseId, CancellationToken ct)
        => Ok(await _leaseService.GetByIdAsync(User.GetRequiredUserId(), User.GetRole(), leaseId, ct));

    [HttpGet("{leaseId:int}/occupants")]
    public async Task<ActionResult<List<LeaseOccupantDto>>> GetOccupants(int leaseId, CancellationToken ct)
        => Ok(await _leaseService.GetOccupantsAsync(User.GetRequiredUserId(), User.GetRole(), leaseId, ct));

    [HttpPost("{leaseId:int}/occupants")]
    [Authorize(Roles = "Tenant,Landlord,Admin")]
    public async Task<ActionResult<LeaseOccupantDto>> AddOccupant(
        int leaseId,
        [FromBody] AddOccupantDto dto,
        CancellationToken ct)
    {
        var created = await _leaseService.AddOccupantAsync(User.GetRequiredUserId(), User.GetRole(), leaseId, dto, ct);
        return Created($"/api/leases/{leaseId}/occupants", created);
    }

    [HttpPut("{leaseId:int}/occupants/{occupantNo:int}")]
    [Authorize(Roles = "Tenant,Landlord,Admin")]
    public async Task<ActionResult<LeaseOccupantDto>> UpdateOccupant(
        int leaseId,
        int occupantNo,
        [FromBody] AddOccupantDto dto,
        CancellationToken ct)
        => Ok(await _leaseService.UpdateOccupantAsync(User.GetRequiredUserId(), User.GetRole(), leaseId, occupantNo, dto, ct));

    [HttpDelete("{leaseId:int}/occupants/{occupantNo:int}")]
    [Authorize(Roles = "Tenant,Landlord,Admin")]
    public async Task<IActionResult> RemoveOccupant(int leaseId, int occupantNo, CancellationToken ct)
    {
        await _leaseService.RemoveOccupantAsync(User.GetRequiredUserId(), User.GetRole(), leaseId, occupantNo, ct);
        return Ok(new { message = "Occupant removed successfully." });
    }

    [HttpPatch("{leaseId:int}/request-termination")]
    [Authorize(Roles = "Tenant,Landlord")]
    public async Task<ActionResult<LeaseDetailDto>> RequestTermination(int leaseId, CancellationToken ct)
        => Ok(await _leaseService.RequestTerminationAsync(User.GetRequiredUserId(), User.GetRole(), leaseId, ct));

    [HttpPatch("{leaseId:int}/cancel-termination-request")]
    [Authorize(Roles = "Tenant,Landlord")]
    public async Task<ActionResult<LeaseDetailDto>> CancelTerminationRequest(int leaseId, CancellationToken ct)
        => Ok(await _leaseService.CancelTerminationRequestAsync(User.GetRequiredUserId(), User.GetRole(), leaseId, ct));

    [HttpPatch("{leaseId:int}/terminate")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<LeaseDetailDto>> Terminate(int leaseId, CancellationToken ct)
        => Ok(await _leaseService.TerminateByAdminAsync(User.GetRequiredUserId(), leaseId, ct));
}
