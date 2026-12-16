using Rental_Property_website.DTOs.Leases;

namespace Rental_Property_website.Services.Interfaces;

public interface ILeaseService
{
    Task<List<LeaseSummaryDto>> GetAllForAdminAsync();
    Task<List<LeaseSummaryDto>> GetMyLeasesAsync(int userId);
    Task<LeaseDetailDto> GetByIdAsync(int currentUserId, string currentRole, int leaseId);
    Task<UpdateLeaseResponseDto> UpdateByAdminAsync(int adminId, int leaseId, UpdateLeaseDto dto);
    Task<LeaseOccupantDto> AddOccupantAsync(int currentUserId, string currentRole, int leaseId, AddOccupantDto dto);
    Task RemoveOccupantAsync(int currentUserId, string currentRole, int leaseId, int occupantNo);
    Task<TerminateLeaseResponseDto> TerminateAsync(int currentUserId, string currentRole, int leaseId);
}
