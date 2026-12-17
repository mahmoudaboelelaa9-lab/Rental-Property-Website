using Rental_Property_website.DTOs.Leases;

namespace Rental_Property_website.Services.Interfaces;

public interface ILeaseService
{
    Task<List<LeaseSummaryDto>> GetAllForAdminAsync(string? status = null);
    Task<List<LeaseSummaryDto>> GetMyLeasesAsync(int userId, string? status = null);
    Task<LeaseDetailDto> GetByIdAsync(int currentUserId, string currentRole, int leaseId);
    Task<UpdateLeaseResponseDto> UpdateByAdminAsync(int adminId, int leaseId, UpdateLeaseDto dto);
    Task<LeaseOccupantDto> AddOccupantAsync(int currentUserId, string currentRole, int leaseId, AddOccupantDto dto);
    Task RemoveOccupantAsync(int currentUserId, string currentRole, int leaseId, int occupantNo);
    Task<LeaseDetailDto> RequestTerminationAsync(int landlordId, int leaseId);
    Task<LeaseDetailDto> CancelTerminationRequestAsync(int landlordId, int leaseId);
    Task<LeaseDetailDto> ApproveTerminationAsync(int adminId, int leaseId);
    Task<LeaseDetailDto> RejectTerminationAsync(int adminId, int leaseId);
    Task<LeaseDetailDto> TerminateByAdminAsync(int adminId, int leaseId);
}
