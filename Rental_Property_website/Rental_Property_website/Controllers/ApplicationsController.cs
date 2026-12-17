using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Rental_Property_website.DTOs.Applications;
using Rental_Property_website.Extensions;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Controllers;

[Route("api/applications")]
[ApiController]
[Authorize(Roles = "Tenant")]
public class ApplicationsController : ControllerBase
{
    private readonly IApplicationService _applicationService;

    public ApplicationsController(IApplicationService applicationService)
    {
        _applicationService = applicationService;
    }

    [HttpPost]
    public async Task<ActionResult<ApplicationResponseDto>> Create([FromBody] CreateApplicationDto dto, CancellationToken ct)
        => Ok(await _applicationService.CreateAsync(User.GetRequiredUserId(), dto, ct));

    [HttpGet("mine")]
    public async Task<ActionResult<List<ApplicationResponseDto>>> GetMyApplications(CancellationToken ct)
        => Ok(await _applicationService.GetMyTenantApplicationsAsync(User.GetRequiredUserId(), ct));

    [HttpPut("{id:int}/cancel")]
    [HttpPatch("{id:int}/cancel")]
    public async Task<ActionResult<CancelApplicationResponseDto>> Cancel(
        int id,
        [FromQuery] string? notes = null,
        CancellationToken ct = default)
        => Ok(await _applicationService.CancelAsync(User.GetRequiredUserId(), id, notes, ct));
}
