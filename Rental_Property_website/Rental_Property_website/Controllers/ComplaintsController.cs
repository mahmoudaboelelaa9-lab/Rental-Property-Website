using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Governance;
using Rental_Property_website.Extensions;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Controllers;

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
    public async Task<ActionResult<ComplaintItemDto>> FileComplaint([FromBody] CreateComplaintDto dto, CancellationToken ct)
    {
        var created = await _complaintService.FileComplaintAsync(
            User.GetRequiredUserId(),
            User.GetRole(),
            dto,
            ct);
        return Created($"/api/complaints/{created.ComplaintId}", created);
    }

    [HttpGet("api/complaints/mine")]
    [Authorize(Roles = "Tenant,Landlord")]
    public async Task<ActionResult<PagedResult<ComplaintItemDto>>> GetMyComplaints(
        [FromQuery] PaginationParams? pagination = null,
        CancellationToken ct = default)
        => Ok(await _complaintService.GetMyComplaintsAsync(
            User.GetRequiredUserId(),
            User.GetRole(),
            pagination ?? new PaginationParams(),
            ct));

    [HttpGet("api/complaints/my-leases")]
    [Authorize(Roles = "Tenant,Landlord")]
    public async Task<ActionResult<List<ComplaintLeaseOptionDto>>> GetMyComplaintLeases(CancellationToken ct)
        => Ok(await _complaintService.GetMyComplaintLeaseOptionsAsync(User.GetRequiredUserId(), User.GetRole(), ct));

    [HttpGet("api/admin/complaints")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<PagedResult<ComplaintItemDto>>> GetAdminComplaints(
        [FromQuery] string? status = null,
        [FromQuery] string? filedBy = null,
        [FromQuery] string? district = null,
        [FromQuery] string? search = null,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        CancellationToken ct = default)
        => Ok(await _complaintService.GetAdminComplaintsAsync(status, filedBy, district, search, page, pageSize, ct));

    [HttpPatch("api/admin/complaints/{id:int}/status")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<ComplaintItemDto>> UpdateComplaintStatus(
        int id,
        [FromBody] UpdateComplaintStatusDto dto,
        CancellationToken ct)
        => Ok(await _complaintService.UpdateComplaintStatusAsync(id, User.GetRequiredUserId(), dto, ct));
}
