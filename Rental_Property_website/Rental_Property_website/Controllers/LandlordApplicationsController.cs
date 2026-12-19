using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Rental_Property_website.DTOs.Applications;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.Extensions;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Controllers
{
    [Route("api/landlord/applications")]
    [ApiController]
    [Authorize(Roles = "Landlord")]
    public class LandlordApplicationsController : ControllerBase
    {
        private readonly IApplicationService _applicationService;

        public LandlordApplicationsController(IApplicationService applicationService)
        {
            _applicationService = applicationService;
        }

        [HttpGet]
        public async Task<ActionResult<PagedResult<ApplicationResponseDto>>> GetIncomingApplications(
            [FromQuery] string? status = null,
            [FromQuery] int? propertyId = null,
            [FromQuery] PaginationParams? pagination = null,
            CancellationToken ct = default)
        {
            var landlordId = User.GetRequiredUserId();
            var paging = pagination ?? new PaginationParams();
            var applications = await _applicationService.GetMyLandlordApplicationsAsync(
                landlordId,
                status,
                propertyId,
                paging,
                ct);

            return Ok(applications);
        }

        [HttpPut("{id:int}/decide")]
        public async Task<ActionResult<DecideApplicationResponseDto>> Decide(
            int id,
            [FromBody] DecideApplicationDto dto,
            CancellationToken ct)
        {
            var landlordId = User.GetRequiredUserId();
            var result = await _applicationService.DecideAsync(landlordId, id, dto, ct);

            return Ok(result);
        }
    }
}
