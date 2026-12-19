using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Rental_Property_website.DTOs.Billing;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.Extensions;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Controllers
{
    [Route("api/invoices")]
    [ApiController]
    [Authorize]
    public class InvoicesController : ControllerBase
    {
        private readonly ITenantInvoiceService _tenantInvoiceService;
        private readonly IPaymentService _paymentService;

        public InvoicesController(
            ITenantInvoiceService tenantInvoiceService,
            IPaymentService paymentService)
        {
            _tenantInvoiceService = tenantInvoiceService;
            _paymentService = paymentService;
        }

        [HttpGet("mine")]
        [Authorize(Roles = "Tenant")]
        public async Task<ActionResult<PagedResult<TenantInvoiceItemDto>>> GetMyInvoices(
            [FromQuery] string? status = null,
            [FromQuery] string? type = null,
            [FromQuery] PaginationParams? pagination = null,
            CancellationToken ct = default)
        {
            var tenantId = User.GetRequiredUserId();
            var paging = pagination ?? new PaginationParams();
            var invoices = await _tenantInvoiceService.GetMyInvoicesAsync(tenantId, status, type, paging, ct);

            return Ok(invoices);
        }

        [HttpGet("{id:int}")]
        [Authorize(Roles = "Tenant,Landlord,Admin")]
        public async Task<ActionResult<InvoiceDetailDto>> GetById(int id, CancellationToken ct)
        {
            var userId = User.GetRequiredUserId();
            var role = User.GetRole();
            var invoice = await _tenantInvoiceService.GetInvoiceByIdAsync(id, userId, role, ct);

            return Ok(invoice);
        }

        [HttpPost("{id:int}/pay")]
        [Authorize(Roles = "Tenant")]
        public async Task<ActionResult<PayInvoiceResponseDto>> Pay(
            int id,
            [FromBody] PayInvoiceDto dto,
            CancellationToken ct)
        {
            var tenantId = User.GetRequiredUserId();
            var result = await _paymentService.PayInvoiceAsync(id, tenantId, dto, ct);

            return Ok(result);
        }
    }
}
