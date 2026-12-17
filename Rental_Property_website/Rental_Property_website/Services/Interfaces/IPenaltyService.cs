using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Governance;

namespace Rental_Property_website.Services.Interfaces;

public interface IPenaltyService
{
    Task<PenaltyItemDto> CreatePenaltyAsync(int adminId, CreatePenaltyDto dto);
    Task<PagedResult<PenaltyItemDto>> GetAdminPenaltiesAsync(
        string? recipientRole = null,
        string? type = null,
        string? source = null,
        string? search = null,
        int page = 1,
        int pageSize = 20);
    Task<List<PenaltyItemDto>> GetMyPenaltiesAsync(int callerUserId, string callerRole);
    Task<TenantPenaltyTargetsDto> GetTenantPenaltyTargetsAsync(int tenantId);
}
