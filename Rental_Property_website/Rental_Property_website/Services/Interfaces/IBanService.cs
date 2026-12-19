using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Governance;

namespace Rental_Property_website.Services.Interfaces
{
    public interface IBanService
    {
        Task<BanRecordDto> IssueBanAsync(int adminId, IssueBanDto dto, CancellationToken ct = default);
        Task<PagedResult<BanRecordDto>> GetBansAsync(
            bool? activeOnly = null,
            string? search = null,
            int page = 1,
            int pageSize = 20,
            CancellationToken ct = default);
        Task<BanRecordDto> LiftBanAsync(int userId, int adminId, CancellationToken ct = default);
        Task<int> SyncExpiredBansAsync(CancellationToken ct = default);
    }
}
