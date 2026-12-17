using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Rental_Property_website.DTOs.Billing;
using Rental_Property_website.Extensions;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Controllers;

[Route("api/landlord")]
[ApiController]
[Authorize(Roles = "Landlord")]
public class PaymentsController : ControllerBase
{
    private readonly IPaymentService _paymentService;

    public PaymentsController(IPaymentService paymentService)
    {
        _paymentService = paymentService;
    }

    [HttpGet("payments")]
    public async Task<ActionResult<List<LandlordPaymentItemDto>>> GetReceivedPayments(
        [FromQuery] int? propertyId = null,
        [FromQuery] DateOnly? from = null,
        [FromQuery] DateOnly? to = null)
        => Ok(await _paymentService.GetLandlordPaymentsAsync(User.GetRequiredUserId(), propertyId, from, to));

    [HttpGet("overdue")]
    public async Task<ActionResult<List<LandlordOverdueItemDto>>> GetOverdueBalances()
        => Ok(await _paymentService.GetLandlordOverdueAsync(User.GetRequiredUserId()));
}
