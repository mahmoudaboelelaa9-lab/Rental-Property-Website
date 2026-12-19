using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Leases;

namespace Rental_Property_website.Services.Interfaces
{
    public interface ILeaseService
    {
        Task<PagedResult<LeaseSummaryDto>> GetAllForAdminAsync(
            string? status,
            string? district,
            string? q,
            PaginationParams paging,
            CancellationToken ct = default);
        Task<PagedResult<LeaseSummaryDto>> GetMyLeasesAsync(
            int userId,
            string? status,
            PaginationParams paging,
            CancellationToken ct = default);
        Task<LeaseDetailDto> GetByIdAsync(int currentUserId, string currentRole, int leaseId, CancellationToken ct = default);
        Task<UpdateLeaseResponseDto> UpdateByAdminAsync(int adminId, int leaseId, UpdateLeaseDto dto, CancellationToken ct = default);
        Task<List<LeaseOccupantDto>> GetOccupantsAsync(int currentUserId, string currentRole, int leaseId, CancellationToken ct = default);
        Task<LeaseOccupantDto> AddOccupantAsync(int currentUserId, string currentRole, int leaseId, AddOccupantDto dto, CancellationToken ct = default);
        Task<LeaseOccupantDto> UpdateOccupantAsync(int currentUserId, string currentRole, int leaseId, int occupantNo, AddOccupantDto dto, CancellationToken ct = default);
        Task RemoveOccupantAsync(int currentUserId, string currentRole, int leaseId, int occupantNo, CancellationToken ct = default);
        Task<LeaseDetailDto> RequestTerminationAsync(int currentUserId, string currentRole, int leaseId, CancellationToken ct = default);
        Task<LeaseDetailDto> CancelTerminationRequestAsync(int currentUserId, string currentRole, int leaseId, CancellationToken ct = default);
        Task<LeaseDetailDto> ApproveTerminationAsync(int adminId, int leaseId, CancellationToken ct = default);
        Task<LeaseDetailDto> RejectTerminationAsync(int adminId, int leaseId, CancellationToken ct = default);
        Task<LeaseDetailDto> TerminateByAdminAsync(int adminId, int leaseId, CancellationToken ct = default);
    }
}
