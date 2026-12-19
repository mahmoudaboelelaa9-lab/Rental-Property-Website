using Rental_Property_website.DTOs.Billing;
using Rental_Property_website.DTOs.Common;

namespace Rental_Property_website.Services.Interfaces
{
    public interface IPaymentService
    {
        Task<PayInvoiceResponseDto> PayInvoiceAsync(int invoiceId, int tenantId, PayInvoiceDto dto, CancellationToken ct = default);
        Task<PagedResult<LandlordPaymentItemDto>> GetLandlordPaymentsAsync(
            int landlordId,
            int? propertyId,
            DateOnly? from,
            DateOnly? to,
            PaginationParams paging,
            CancellationToken ct = default);
        Task<PagedResult<LandlordOverdueItemDto>> GetLandlordOverdueAsync(
            int landlordId,
            PaginationParams paging,
            CancellationToken ct = default);
    }
}
