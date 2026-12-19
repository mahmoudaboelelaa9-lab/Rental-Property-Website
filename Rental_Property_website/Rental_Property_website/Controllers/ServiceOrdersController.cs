using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Marketplace;
using Rental_Property_website.Extensions;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Controllers
{
    [Route("api/landlord/orders")]
    [ApiController]
    public class ServiceOrdersController : ControllerBase
    {
        private readonly IServiceOrderService _orderService;

        public ServiceOrdersController(IServiceOrderService orderService)
        {
            _orderService = orderService;
        }

        [HttpGet("maintenance-options")]
        [Authorize(Roles = "Landlord")]
        public async Task<ActionResult<List<LandlordMaintenanceOptionDto>>> GetLinkableMaintenanceRequests(
            CancellationToken ct)
        {
            var landlordId = User.GetRequiredUserId();
            var options = await _orderService.GetLinkableMaintenanceRequestsAsync(landlordId, ct);

            return Ok(options);
        }

        [HttpPost]
        [Authorize(Roles = "Landlord")]
        public async Task<ActionResult<ServiceOrderDto>> CreateOrder(
            [FromBody] CreateServiceOrderDto dto,
            CancellationToken ct)
        {
            var landlordId = User.GetRequiredUserId();
            var created = await _orderService.CreateOrderAsync(landlordId, dto, ct);

            return CreatedAtAction(nameof(GetOrderById), new { id = created.OrderId }, created);
        }

        [HttpGet]
        [Authorize(Roles = "Landlord")]
        public async Task<ActionResult<PagedResult<ServiceOrderDto>>> GetMyOrders(
            [FromQuery] string? status = null,
            [FromQuery] PaginationParams? pagination = null,
            CancellationToken ct = default)
        {
            var landlordId = User.GetRequiredUserId();
            var paging = pagination ?? new PaginationParams();
            var orders = await _orderService.GetLandlordOrdersAsync(landlordId, status, paging, ct);

            return Ok(orders);
        }

        [HttpGet("{id:int}")]
        [Authorize(Roles = "Landlord,Admin")]
        public async Task<ActionResult<ServiceOrderDto>> GetOrderById(int id, CancellationToken ct)
        {
            var userId = User.GetRequiredUserId();
            var role = User.GetRole();
            var order = await _orderService.GetOrderByIdAsync(id, userId, role, ct);

            return Ok(order);
        }

        [HttpPatch("{id:int}/status")]
        [Authorize(Roles = "Landlord,Admin")]
        public async Task<ActionResult<ServiceOrderDto>> UpdateOrderStatus(
            int id,
            [FromBody] UpdateServiceOrderStatusDto dto,
            CancellationToken ct)
        {
            var userId = User.GetRequiredUserId();
            var role = User.GetRole();
            var updated = await _orderService.UpdateOrderStatusAsync(id, userId, role, dto, ct);

            return Ok(updated);
        }
    }
}
