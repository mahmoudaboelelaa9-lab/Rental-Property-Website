using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Properties;
using Rental_Property_website.Extensions;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Controllers
{
    [Route("api/admin/properties")]
    [ApiController]
    [Authorize(Roles = "Admin")]
    public class AdminPropertiesController : ControllerBase
    {
        private readonly IPropertyService _propertyService;

        public AdminPropertiesController(IPropertyService propertyService)
        {
            _propertyService = propertyService;
        }

        [HttpGet]
        public async Task<ActionResult<PagedResult<PropertyResponseDto>>> GetAll(
            [FromQuery] string? status = null,
            [FromQuery] string? search = null,
            [FromQuery] PaginationParams? pagination = null,
            CancellationToken ct = default)
        {
            var paging = pagination ?? new PaginationParams();
            var properties = await _propertyService.GetAllForAdminAsync(status, search, paging, ct);

            return Ok(properties);
        }

        [HttpGet("flagged")]
        public async Task<ActionResult<PagedResult<FlaggedPropertyDto>>> GetFlagged(
            [FromQuery] int minComplaints = 1,
            [FromQuery] string? status = null,
            [FromQuery] string? district = null,
            [FromQuery] string? search = null,
            [FromQuery] PaginationParams? pagination = null,
            CancellationToken ct = default)
        {
            var paging = pagination ?? new PaginationParams();
            var flagged = await _propertyService.GetFlaggedForAdminAsync(
                minComplaints,
                status,
                district,
                search,
                paging,
                ct);

            return Ok(flagged);
        }

        [HttpPatch("{id:int}/status")]
        public async Task<ActionResult<PropertyResponseDto>> UpdateStatus(
            int id,
            [FromBody] UpdatePropertyStatusDto dto,
            CancellationToken ct)
        {
            var adminId = User.GetRequiredUserId();
            var updated = await _propertyService.UpdateStatusByAdminAsync(adminId, id, dto, ct);

            return Ok(updated);
        }

        [HttpPatch("{id:int}/approve")]
        public async Task<ActionResult<PropertyResponseDto>> Approve(int id, CancellationToken ct)
        {
            var adminId = User.GetRequiredUserId();
            var approved = await _propertyService.ApproveByAdminAsync(adminId, id, ct);

            return Ok(approved);
        }

        [HttpPatch("{id:int}/reject")]
        public async Task<ActionResult<PropertyResponseDto>> Reject(int id, CancellationToken ct)
        {
            var adminId = User.GetRequiredUserId();
            var rejected = await _propertyService.RejectByAdminAsync(adminId, id, ct);

            return Ok(rejected);
        }

        [HttpPatch("{id:int}/force-delist")]
        public async Task<ActionResult<ForceDelistResponseDto>> ForceDelist(
            int id,
            [FromBody] ForceDelistPropertyDto? dto,
            CancellationToken ct)
        {
            var adminId = User.GetRequiredUserId();
            var reason = dto?.Reason;
            var result = await _propertyService.ForceDelistByAdminAsync(adminId, id, reason, ct);

            return Ok(result);
        }

        [HttpDelete("{id:int}")]
        public async Task<IActionResult> Delete(int id, CancellationToken ct)
        {
            var adminId = User.GetRequiredUserId();
            var role = User.GetRole();
            await _propertyService.DeleteAsync(adminId, role, id, ct);

            return Ok(new { message = "Property deleted successfully." });
        }
    }
}
