using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Marketplace;
using Rental_Property_website.Extensions;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Controllers;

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
    public async Task<ActionResult<List<LandlordMaintenanceOptionDto>>> GetLinkableMaintenanceRequests(CancellationToken ct)
        => Ok(await _orderService.GetLinkableMaintenanceRequestsAsync(User.GetRequiredUserId(), ct));

    [HttpPost]
    [Authorize(Roles = "Landlord")]
    public async Task<ActionResult<ServiceOrderDto>> CreateOrder([FromBody] CreateServiceOrderDto dto, CancellationToken ct)
    {
        var created = await _orderService.CreateOrderAsync(User.GetRequiredUserId(), dto, ct);
        return CreatedAtAction(nameof(GetOrderById), new { id = created.OrderId }, created);
    }

    [HttpGet]
    [Authorize(Roles = "Landlord")]
    public async Task<ActionResult<PagedResult<ServiceOrderDto>>> GetMyOrders(
        [FromQuery] string? status = null,
        [FromQuery] PaginationParams? pagination = null,
        CancellationToken ct = default)
        => Ok(await _orderService.GetLandlordOrdersAsync(
            User.GetRequiredUserId(),
            status,
            pagination ?? new PaginationParams(),
            ct));

    [HttpGet("{id:int}")]
    [Authorize(Roles = "Landlord,Admin")]
    public async Task<ActionResult<ServiceOrderDto>> GetOrderById(int id, CancellationToken ct)
        => Ok(await _orderService.GetOrderByIdAsync(id, User.GetRequiredUserId(), User.GetRole(), ct));

    [HttpPatch("{id:int}/status")]
    [Authorize(Roles = "Landlord,Admin")]
    public async Task<ActionResult<ServiceOrderDto>> UpdateOrderStatus(
        int id,
        [FromBody] UpdateServiceOrderStatusDto dto,
        CancellationToken ct)
        => Ok(await _orderService.UpdateOrderStatusAsync(id, User.GetRequiredUserId(), User.GetRole(), dto, ct));
}
