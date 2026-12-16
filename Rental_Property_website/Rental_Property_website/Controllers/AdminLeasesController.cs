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
    public async Task<ActionResult<List<LeaseSummaryDto>>> GetAll()
        => Ok(await _leaseService.GetAllForAdminAsync());

    [HttpPut("{leaseId:int}")]
    public async Task<ActionResult<UpdateLeaseResponseDto>> Update(int leaseId, [FromBody] UpdateLeaseDto dto)
        => Ok(await _leaseService.UpdateByAdminAsync(User.GetRequiredUserId(), leaseId, dto));
}
