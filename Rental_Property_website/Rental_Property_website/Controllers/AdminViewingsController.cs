using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Viewings;
using Rental_Property_website.Extensions;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Controllers
{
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
        public async Task<ActionResult<PagedResult<ViewingResponseDto>>> GetAll(
            [FromQuery] string? status = null,
            [FromQuery] PaginationParams? pagination = null,
            CancellationToken ct = default)
        {
            var paging = pagination ?? new PaginationParams();
            var viewings = await _viewingService.GetAllForAdminAsync(status, paging, ct);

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
            var adminId = User.GetRequiredUserId();
            var role = User.GetRole();
            var updated = await _viewingService.UpdateStatusAsync(
                adminId,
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
