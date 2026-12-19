using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Rental_Property_website.DTOs.Billing;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.Extensions;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Controllers
{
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
        public async Task<ActionResult<PagedResult<LandlordPaymentItemDto>>> GetReceivedPayments(
            [FromQuery] int? propertyId = null,
            [FromQuery] DateOnly? from = null,
            [FromQuery] DateOnly? to = null,
            [FromQuery] PaginationParams? pagination = null,
            CancellationToken ct = default)
        {
            var landlordId = User.GetRequiredUserId();
            var paging = pagination ?? new PaginationParams();
            var payments = await _paymentService.GetLandlordPaymentsAsync(
                landlordId,
                propertyId,
                from,
                to,
                paging,
                ct);

            return Ok(payments);
        }

        [HttpGet("overdue")]
        public async Task<ActionResult<PagedResult<LandlordOverdueItemDto>>> GetOverdueBalances(
            [FromQuery] PaginationParams? pagination = null,
            CancellationToken ct = default)
        {
            var landlordId = User.GetRequiredUserId();
            var paging = pagination ?? new PaginationParams();
            var overdue = await _paymentService.GetLandlordOverdueAsync(landlordId, paging, ct);

            return Ok(overdue);
        }
    }
}
