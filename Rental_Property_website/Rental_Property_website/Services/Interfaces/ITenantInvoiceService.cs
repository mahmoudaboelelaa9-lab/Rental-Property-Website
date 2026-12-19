using Rental_Property_website.DTOs.Billing;
using Rental_Property_website.DTOs.Common;

namespace Rental_Property_website.Services.Interfaces
{
    public interface ITenantInvoiceService
    {
        Task<PagedResult<TenantInvoiceItemDto>> GetMyInvoicesAsync(
            int tenantId,
            string? status,
            string? type,
            PaginationParams paging,
            CancellationToken ct = default);

        Task<InvoiceDetailDto> GetInvoiceByIdAsync(
            int invoiceId,
            int callerUserId,
            string callerRole,
            CancellationToken ct = default);
    }
}
