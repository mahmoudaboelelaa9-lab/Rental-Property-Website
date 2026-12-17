using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Rental_Property_website.DTOs.Viewings;
using Rental_Property_website.Extensions;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Controllers;

[Route("api/admin/viewings")]
[ApiController]
[Authorize(Roles = "Admin")]
public class AdminViewingsController : ControllerBase
{
    private readonly IViewingService _viewingService;

    public AdminViewingsController(IViewingService viewingService)
    {
        _viewingService = viewingService;
    }

    [HttpGet]
    public async Task<ActionResult<List<ViewingResponseDto>>> GetAll([FromQuery] string? status, CancellationToken ct)
        => Ok(await _viewingService.GetAllForAdminAsync(status, ct));

    [HttpPut("{propertyId:int}/{tenantId:int}/{viewingDate}")]
    public async Task<ActionResult<ViewingResponseDto>> UpdateStatus(
        int propertyId,
        int tenantId,
        DateOnly viewingDate,
        [FromBody] UpdateViewingStatusDto dto,
        CancellationToken ct)
        => Ok(await _viewingService.UpdateStatusAsync(
            User.GetRequiredUserId(), User.GetRole(), propertyId, tenantId, viewingDate, dto, ct));
}
