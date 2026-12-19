using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Marketplace;

namespace Rental_Property_website.Services.Interfaces
{
    public interface IServiceOrderService
    {
        Task<List<LandlordMaintenanceOptionDto>> GetLinkableMaintenanceRequestsAsync(int landlordId, CancellationToken ct = default);
        Task<ServiceOrderDto> CreateOrderAsync(int landlordId, CreateServiceOrderDto dto, CancellationToken ct = default);
        Task<PagedResult<ServiceOrderDto>> GetLandlordOrdersAsync(
            int landlordId,
            string? status,
            PaginationParams paging,
            CancellationToken ct = default);
        Task<ServiceOrderDto> GetOrderByIdAsync(int orderId, int callerUserId, string callerRole, CancellationToken ct = default);
        Task<ServiceOrderDto> UpdateOrderStatusAsync(
            int orderId,
            int callerUserId,
            string callerRole,
            UpdateServiceOrderStatusDto dto,
            CancellationToken ct = default);
    }
}
