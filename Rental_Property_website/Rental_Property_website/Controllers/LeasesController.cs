using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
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
    public async Task<ActionResult<List<LeaseSummaryDto>>> GetMyLeases([FromQuery] string? status = null)
        => Ok(await _leaseService.GetMyLeasesAsync(User.GetRequiredUserId(), status));

    [HttpGet("{leaseId:int}")]
    public async Task<ActionResult<LeaseDetailDto>> GetById(int leaseId)
        => Ok(await _leaseService.GetByIdAsync(User.GetRequiredUserId(), User.GetRole(), leaseId));

    [HttpPost("{leaseId:int}/occupants")]
    [Authorize(Roles = "Landlord,Admin")]
    public async Task<ActionResult<LeaseOccupantDto>> AddOccupant(int leaseId, [FromBody] AddOccupantDto dto)
        => Ok(await _leaseService.AddOccupantAsync(User.GetRequiredUserId(), User.GetRole(), leaseId, dto));

    [HttpDelete("{leaseId:int}/occupants/{occupantNo:int}")]
    [Authorize(Roles = "Landlord,Admin")]
    public async Task<IActionResult> RemoveOccupant(int leaseId, int occupantNo)
    {
        await _leaseService.RemoveOccupantAsync(User.GetRequiredUserId(), User.GetRole(), leaseId, occupantNo);
        return Ok(new { message = "Occupant removed successfully." });
    }

    [HttpPatch("{leaseId:int}/request-termination")]
    [Authorize(Roles = "Landlord")]
    public async Task<ActionResult<LeaseDetailDto>> RequestTermination(int leaseId)
        => Ok(await _leaseService.RequestTerminationAsync(User.GetRequiredUserId(), leaseId));

    [HttpPatch("{leaseId:int}/cancel-termination-request")]
    [Authorize(Roles = "Landlord")]
    public async Task<ActionResult<LeaseDetailDto>> CancelTerminationRequest(int leaseId)
        => Ok(await _leaseService.CancelTerminationRequestAsync(User.GetRequiredUserId(), leaseId));

    [HttpPatch("{leaseId:int}/terminate")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<LeaseDetailDto>> Terminate(int leaseId)
        => Ok(await _leaseService.TerminateByAdminAsync(User.GetRequiredUserId(), leaseId));
}
