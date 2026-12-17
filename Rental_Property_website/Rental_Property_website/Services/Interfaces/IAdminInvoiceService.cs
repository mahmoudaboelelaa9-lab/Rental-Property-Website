using Rental_Property_website.DTOs.Billing;
using Rental_Property_website.DTOs.Common;

namespace Rental_Property_website.Services.Interfaces;

public interface IAdminInvoiceService
{
    Task<PagedResult<AdminInvoiceItemDto>> GetAllInvoicesAsync(
        string? status = null,
        string? type = null,
        string? district = null,
        int? tenantId = null,
        int? leaseId = null,
        string? search = null,
        int page = 1,
        int pageSize = 20,
        CancellationToken ct = default);

    Task<InvoiceDetailDto> AdjustInvoiceAsync(
        int invoiceId,
        int adminId,
        AdjustInvoiceDto dto,
        CancellationToken ct = default);

    Task<InvoiceDetailDto> AdjustInvoiceInternalAsync(
        int invoiceId,
        int adminId,
        decimal adjustmentAmount,
        string reason,
        int? complaintId,
        bool recordPenalty = true,
        CancellationToken ct = default);

    Task<InvoiceDetailDto> UpdateInvoiceStatusAsync(
        int invoiceId,
        int adminId,
        UpdateInvoiceStatusDto dto,
        CancellationToken ct = default);

    Task<InvoiceDetailDto> MarkPaymentRefundedAsync(
        int paymentId,
        int adminId,
        CancellationToken ct = default);
}
