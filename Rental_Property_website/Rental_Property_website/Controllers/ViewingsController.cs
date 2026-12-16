using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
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
    public async Task<ActionResult<ViewingResponseDto>> Schedule([FromBody] CreateViewingDto dto)
        => Ok(await _viewingService.ScheduleAsync(User.GetRequiredUserId(), dto));

    [HttpGet("mine")]
    public async Task<ActionResult<List<ViewingResponseDto>>> GetMyViewings([FromQuery] string? status)
        => Ok(await _viewingService.GetTenantViewingsAsync(User.GetRequiredUserId(), status));

    [HttpPut("{propertyId:int}/{tenantId:int}/{viewingDate}")]
    public async Task<ActionResult<ViewingResponseDto>> UpdateStatus(
        int propertyId,
        int tenantId,
        DateOnly viewingDate,
        [FromBody] UpdateViewingStatusDto dto)
        => Ok(await _viewingService.UpdateStatusAsync(
            User.GetRequiredUserId(), User.GetRole(), propertyId, tenantId, viewingDate, dto));
}
