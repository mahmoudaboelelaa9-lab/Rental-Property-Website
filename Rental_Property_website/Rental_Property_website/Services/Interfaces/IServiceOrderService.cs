using Rental_Property_website.DTOs.Marketplace;

namespace Rental_Property_website.Services.Interfaces;

public interface IServiceOrderService
{
    Task<List<LandlordMaintenanceOptionDto>> GetLinkableMaintenanceRequestsAsync(int landlordId);
    Task<ServiceOrderDto> CreateOrderAsync(int landlordId, CreateServiceOrderDto dto);
    Task<List<ServiceOrderDto>> GetLandlordOrdersAsync(int landlordId, string? status = null);
    Task<ServiceOrderDto> GetOrderByIdAsync(int orderId, int callerUserId, string callerRole);
    Task<ServiceOrderDto> UpdateOrderStatusAsync(int orderId, int callerUserId, string callerRole, UpdateServiceOrderStatusDto dto);
}
