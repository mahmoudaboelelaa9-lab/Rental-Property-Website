using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Viewings;
using Rental_Property_website.Extensions;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Controllers;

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
    public async Task<ActionResult<ViewingResponseDto>> Schedule([FromBody] CreateViewingDto dto, CancellationToken ct)
    {
        var created = await _viewingService.ScheduleAsync(User.GetRequiredUserId(), dto, ct);
        return Created("/api/viewings/mine", created);
    }

    [HttpGet("mine")]
    public async Task<ActionResult<PagedResult<ViewingResponseDto>>> GetMyViewings(
        [FromQuery] string? status = null,
        [FromQuery] PaginationParams? pagination = null,
        CancellationToken ct = default)
        => Ok(await _viewingService.GetTenantViewingsAsync(
            User.GetRequiredUserId(),
            status,
            pagination ?? new PaginationParams(),
            ct));

    [HttpPut("{propertyId:int}/{tenantId:int}/{viewingDate}")]
    public async Task<ActionResult<ViewingResponseDto>> UpdateStatus(
        int propertyId,
        int tenantId,
        DateOnly viewingDate,
        [FromBody] UpdateViewingStatusDto dto,
        CancellationToken ct)
        => Ok(await _viewingService.UpdateStatusAsync(
            User.GetRequiredUserId(), User.GetRole(), propertyId, tenantId, viewingDate, dto, ct));

    [HttpPatch("{propertyId:int}/{viewingDate}/cancel")]
    public async Task<ActionResult<ViewingResponseDto>> CancelMyViewing(
        int propertyId,
        DateOnly viewingDate,
        [FromBody] CancelViewingDto? body,
        CancellationToken ct)
    {
        var tenantId = User.GetRequiredUserId();
        var dto = new UpdateViewingStatusDto
        {
            Status = "Cancelled",
            FeedbackNotes = body?.FeedbackNotes
        };
        return Ok(await _viewingService.UpdateStatusAsync(
            tenantId, User.GetRole(), propertyId, tenantId, viewingDate, dto, ct));
    }
}
