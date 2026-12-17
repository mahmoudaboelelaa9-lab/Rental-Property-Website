using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Rental_Property_website.DTOs.Leases;
using Rental_Property_website.Extensions;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Controllers;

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
    public async Task<ActionResult<List<LeaseSummaryDto>>> GetAll([FromQuery] string? status = null)
        => Ok(await _leaseService.GetAllForAdminAsync(status));

    [HttpPut("{leaseId:int}")]
    public async Task<ActionResult<UpdateLeaseResponseDto>> Update(int leaseId, [FromBody] UpdateLeaseDto dto)
        => Ok(await _leaseService.UpdateByAdminAsync(User.GetRequiredUserId(), leaseId, dto));

    [HttpPatch("{leaseId:int}/approve-termination")]
    public async Task<ActionResult<LeaseDetailDto>> ApproveTermination(int leaseId)
        => Ok(await _leaseService.ApproveTerminationAsync(User.GetRequiredUserId(), leaseId));

    [HttpPatch("{leaseId:int}/reject-termination")]
    public async Task<ActionResult<LeaseDetailDto>> RejectTermination(int leaseId)
        => Ok(await _leaseService.RejectTerminationAsync(User.GetRequiredUserId(), leaseId));
}
