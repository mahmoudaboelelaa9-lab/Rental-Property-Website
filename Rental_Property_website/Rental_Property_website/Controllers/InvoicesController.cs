using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Rental_Property_website.DTOs.Billing;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.Extensions;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Controllers;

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
        => Ok(await _tenantInvoiceService.GetMyInvoicesAsync(
            User.GetRequiredUserId(),
            status,
            type,
            pagination ?? new PaginationParams(),
            ct));

    [HttpGet("{id:int}")]
    [Authorize(Roles = "Tenant,Landlord,Admin")]
    public async Task<ActionResult<InvoiceDetailDto>> GetById(int id, CancellationToken ct)
        => Ok(await _tenantInvoiceService.GetInvoiceByIdAsync(id, User.GetRequiredUserId(), User.GetRole(), ct));

    [HttpPost("{id:int}/pay")]
    [Authorize(Roles = "Tenant")]
    public async Task<ActionResult<PayInvoiceResponseDto>> Pay(int id, [FromBody] PayInvoiceDto dto, CancellationToken ct)
        => Ok(await _paymentService.PayInvoiceAsync(id, User.GetRequiredUserId(), dto, ct));
}
