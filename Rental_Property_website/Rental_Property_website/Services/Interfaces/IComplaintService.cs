using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Governance;

namespace Rental_Property_website.Services.Interfaces;

public interface IComplaintService
{
    Task<ComplaintItemDto> FileComplaintAsync(int callerUserId, string callerRole, CreateComplaintDto dto);
    Task<List<ComplaintItemDto>> GetMyComplaintsAsync(int callerUserId, string callerRole);
    Task<List<ComplaintLeaseOptionDto>> GetMyComplaintLeaseOptionsAsync(int callerUserId, string callerRole);
    Task<PagedResult<ComplaintItemDto>> GetAdminComplaintsAsync(
        string? status = null,
        string? filedBy = null,
        string? district = null,
        string? search = null,
        int page = 1,
        int pageSize = 20);
    Task<ComplaintItemDto> UpdateComplaintStatusAsync(int complaintId, int adminId, UpdateComplaintStatusDto dto);
}
