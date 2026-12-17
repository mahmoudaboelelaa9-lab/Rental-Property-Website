using Rental_Property_website.DTOs.Billing;

namespace Rental_Property_website.Services.Interfaces;

public interface ITenantInvoiceService
{
    Task<List<TenantInvoiceItemDto>> GetMyInvoicesAsync(int tenantId, string? status = null, string? type = null);
    Task<InvoiceDetailDto> GetInvoiceByIdAsync(int invoiceId, int callerUserId, string callerRole);
}
