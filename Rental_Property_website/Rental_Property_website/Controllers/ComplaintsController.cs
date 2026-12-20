using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Governance;
using Rental_Property_website.Extensions;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Controllers
{
    [ApiController]
    public class ComplaintsController : ControllerBase
    {
        private readonly IComplaintService _complaintService;

        public ComplaintsController(IComplaintService complaintService)
        {
            _complaintService = complaintService;
        }

        [HttpPost("api/complaints")]
        [Authorize(Roles = "Tenant,Landlord")]
        public async Task<ActionResult<ComplaintItemDto>> FileComplaint(
            [FromBody] CreateComplaintDto dto,
            CancellationToken ct)
        {
            var userId = User.GetRequiredUserId();
            var role = User.GetRole();
            var created = await _complaintService.FileComplaintAsync(userId, role, dto, ct);

            return Created($"/api/complaints/{created.ComplaintId}", created);
        }

        [HttpGet("api/complaints/mine")]
        [Authorize(Roles = "Tenant,Landlord")]
        public async Task<ActionResult<PagedResult<ComplaintItemDto>>> GetMyComplaints(
            [FromQuery] string? direction = null,
            [FromQuery] PaginationParams? pagination = null,
            CancellationToken ct = default)
        {
            var userId = User.GetRequiredUserId();
            var role = User.GetRole();
            var paging = pagination ?? new PaginationParams();
            var complaints = await _complaintService.GetMyComplaintsAsync(userId, role, paging, direction, ct);

            return Ok(complaints);
        }

        [HttpGet("api/complaints/my-leases")]
        [Authorize(Roles = "Tenant,Landlord")]
        public async Task<ActionResult<List<ComplaintLeaseOptionDto>>> GetMyComplaintLeases(CancellationToken ct)
        {
            var userId = User.GetRequiredUserId();
            var role = User.GetRole();
            var leases = await _complaintService.GetMyComplaintLeaseOptionsAsync(userId, role, ct);

            return Ok(leases);
        }

        [HttpGet("api/admin/complaints")]
        [Authorize(Roles = "Admin")]
        public async Task<ActionResult<PagedResult<ComplaintItemDto>>> GetAdminComplaints(
            [FromQuery] string? status = null,
            [FromQuery] string? filedBy = null,
            [FromQuery] string? district = null,
            [FromQuery] string? search = null,
            [FromQuery] int? involvedUserId = null,
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 20,
            CancellationToken ct = default)
        {
            var complaints = await _complaintService.GetAdminComplaintsAsync(
                status,
                filedBy,
                district,
                search,
                involvedUserId,
                page,
                pageSize,
                ct);

            return Ok(complaints);
        }

        [HttpPatch("api/admin/complaints/{id:int}/status")]
        [Authorize(Roles = "Admin")]
        public async Task<ActionResult<ComplaintItemDto>> UpdateComplaintStatus(
            int id,
            [FromBody] UpdateComplaintStatusDto dto,
            CancellationToken ct)
        {
            var adminId = User.GetRequiredUserId();
            var updated = await _complaintService.UpdateComplaintStatusAsync(id, adminId, dto, ct);

            return Ok(updated);
        }
    }
}
