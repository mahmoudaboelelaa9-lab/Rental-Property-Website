using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Viewings;
using Rental_Property_website.Extensions;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Controllers
{
    [Route("api/viewings")]
    [ApiController]
    [Authorize(Roles = "Tenant")]
    public class ViewingsController : ControllerBase
    {
        private readonly IViewingService _viewingService;

        public ViewingsController(IViewingService viewingService)
        {
            _viewingService = viewingService;
        }

        [HttpPost]
        public async Task<ActionResult<ViewingResponseDto>> Schedule(
            [FromBody] CreateViewingDto dto,
            CancellationToken ct)
        {
            var tenantId = User.GetRequiredUserId();
            var created = await _viewingService.ScheduleAsync(tenantId, dto, ct);

            return Created("/api/viewings/mine", created);
        }

        [HttpGet("mine")]
        public async Task<ActionResult<PagedResult<ViewingResponseDto>>> GetMyViewings(
            [FromQuery] string? status = null,
            [FromQuery] PaginationParams? pagination = null,
            CancellationToken ct = default)
        {
            var tenantId = User.GetRequiredUserId();
            var paging = pagination ?? new PaginationParams();
            var viewings = await _viewingService.GetTenantViewingsAsync(tenantId, status, paging, ct);

            return Ok(viewings);
        }

        [HttpPut("{propertyId:int}/{tenantId:int}/{viewingDate}")]
        public async Task<ActionResult<ViewingResponseDto>> UpdateStatus(
            int propertyId,
            int tenantId,
            DateOnly viewingDate,
            [FromBody] UpdateViewingStatusDto dto,
            CancellationToken ct)
        {
            var currentUserId = User.GetRequiredUserId();
            var role = User.GetRole();
            var updated = await _viewingService.UpdateStatusAsync(
                currentUserId,
                role,
                propertyId,
                tenantId,
                viewingDate,
                dto,
                ct);

            return Ok(updated);
        }

        [HttpPatch("{propertyId:int}/{viewingDate}/cancel")]
        public async Task<ActionResult<ViewingResponseDto>> CancelMyViewing(
            int propertyId,
            DateOnly viewingDate,
            [FromBody] CancelViewingDto? body,
            CancellationToken ct)
        {
            var tenantId = User.GetRequiredUserId();
            var role = User.GetRole();
            var dto = new UpdateViewingStatusDto
            {
                Status = "Cancelled",
                FeedbackNotes = body?.FeedbackNotes
            };

            var updated = await _viewingService.UpdateStatusAsync(
                tenantId,
                role,
                propertyId,
                tenantId,
                viewingDate,
                dto,
                ct);

            return Ok(updated);
        }
    }
}
