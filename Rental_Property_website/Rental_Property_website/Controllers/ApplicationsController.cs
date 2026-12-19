using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Rental_Property_website.DTOs.Applications;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.Extensions;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Controllers
{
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
        public async Task<ActionResult<ApplicationResponseDto>> Create(
            [FromBody] CreateApplicationDto dto,
            CancellationToken ct)
        {
            var tenantId = User.GetRequiredUserId();
            var created = await _applicationService.CreateAsync(tenantId, dto, ct);

            return Created("/api/applications/mine", created);
        }

        [HttpGet("mine")]
        public async Task<ActionResult<PagedResult<ApplicationResponseDto>>> GetMyApplications(
            [FromQuery] PaginationParams? pagination = null,
            CancellationToken ct = default)
        {
            var tenantId = User.GetRequiredUserId();
            var paging = pagination ?? new PaginationParams();
            var applications = await _applicationService.GetMyTenantApplicationsAsync(tenantId, paging, ct);

            return Ok(applications);
        }

        [HttpPut("{id:int}/cancel")]
        [HttpPatch("{id:int}/cancel")]
        public async Task<ActionResult<CancelApplicationResponseDto>> Cancel(
            int id,
            [FromQuery] string? notes = null,
            CancellationToken ct = default)
        {
            var tenantId = User.GetRequiredUserId();
            var result = await _applicationService.CancelAsync(tenantId, id, notes, ct);

            return Ok(result);
        }
    }
}
