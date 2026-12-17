using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Viewings;
using Rental_Property_website.Extensions;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Controllers;

[Route("api/landlord/viewings")]
[ApiController]
[Authorize(Roles = "Landlord")]
public class LandlordViewingsController : ControllerBase
{
    private readonly IViewingService _viewingService;

    public LandlordViewingsController(IViewingService viewingService)
    {
        _viewingService = viewingService;
    }

    [HttpGet]
    public async Task<ActionResult<PagedResult<ViewingResponseDto>>> GetLandlordViewings(
        [FromQuery] string? status = null,
        [FromQuery] int? propertyId = null,
        [FromQuery] PaginationParams? pagination = null,
        CancellationToken ct = default)
        => Ok(await _viewingService.GetLandlordViewingsAsync(
            User.GetRequiredUserId(),
            status,
            propertyId,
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
}
