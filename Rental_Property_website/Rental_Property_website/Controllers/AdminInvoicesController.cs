using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Rental_Property_website.DTOs.Billing;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.Extensions;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Controllers;

[Route("api/admin")]
[ApiController]
[Authorize(Roles = "Admin")]
public class AdminInvoicesController : ControllerBase
{
    private readonly IAdminInvoiceService _adminInvoiceService;

    public AdminInvoicesController(IAdminInvoiceService adminInvoiceService)
    {
        _adminInvoiceService = adminInvoiceService;
    }

    [HttpGet("invoices")]
    public async Task<ActionResult<PagedResult<AdminInvoiceItemDto>>> GetAllInvoices(
        [FromQuery] string? status = null,
        [FromQuery] string? type = null,
        [FromQuery] string? district = null,
        [FromQuery] int? tenantId = null,
        [FromQuery] int? leaseId = null,
        [FromQuery] string? search = null,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        CancellationToken ct = default)
        => Ok(await _adminInvoiceService.GetAllInvoicesAsync(status, type, district, tenantId, leaseId, search, page, pageSize, ct));

    [HttpPost("invoices/{id:int}/adjust")]
    public async Task<ActionResult<InvoiceDetailDto>> AdjustInvoice(int id, [FromBody] AdjustInvoiceDto dto, CancellationToken ct)
        => Ok(await _adminInvoiceService.AdjustInvoiceAsync(id, User.GetRequiredUserId(), dto, ct));

    [HttpPatch("invoices/{id:int}/status")]
    public async Task<ActionResult<InvoiceDetailDto>> UpdateInvoiceStatus(int id, [FromBody] UpdateInvoiceStatusDto dto, CancellationToken ct)
        => Ok(await _adminInvoiceService.UpdateInvoiceStatusAsync(id, User.GetRequiredUserId(), dto, ct));

    [HttpPatch("payments/{paymentId:int}/refund")]
    public async Task<ActionResult<InvoiceDetailDto>> MarkPaymentRefunded(int paymentId, CancellationToken ct)
        => Ok(await _adminInvoiceService.MarkPaymentRefundedAsync(paymentId, User.GetRequiredUserId(), ct));
}
