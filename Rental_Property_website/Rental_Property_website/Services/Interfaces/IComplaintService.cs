using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Governance;

namespace Rental_Property_website.Services.Interfaces
{
    public interface IComplaintService
    {
        Task<ComplaintItemDto> FileComplaintAsync(
            int callerUserId,
            string callerRole,
            CreateComplaintDto dto,
            CancellationToken ct = default);
        Task<PagedResult<ComplaintItemDto>> GetMyComplaintsAsync(
            int callerUserId,
            string callerRole,
            PaginationParams paging,
            string? direction = null,
            CancellationToken ct = default);
        Task<List<ComplaintLeaseOptionDto>> GetMyComplaintLeaseOptionsAsync(
            int callerUserId,
            string callerRole,
            CancellationToken ct = default);
        Task<PagedResult<ComplaintItemDto>> GetAdminComplaintsAsync(
            string? status = null,
            string? filedBy = null,
            string? district = null,
            string? search = null,
            int? involvedUserId = null,
            int page = 1,
            int pageSize = 20,
            CancellationToken ct = default);
        Task<ComplaintItemDto> UpdateComplaintStatusAsync(
            int complaintId,
            int adminId,
            UpdateComplaintStatusDto dto,
            CancellationToken ct = default);
    }
}
