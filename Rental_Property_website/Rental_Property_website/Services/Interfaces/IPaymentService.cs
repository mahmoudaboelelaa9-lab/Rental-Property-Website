using Rental_Property_website.DTOs.Billing;

namespace Rental_Property_website.Services.Interfaces;

public interface IPaymentService
{
    Task<PayInvoiceResponseDto> PayInvoiceAsync(int invoiceId, int tenantId, PayInvoiceDto dto);
    Task<List<LandlordPaymentItemDto>> GetLandlordPaymentsAsync(
        int landlordId,
        int? propertyId = null,
        DateOnly? from = null,
        DateOnly? to = null);
    Task<List<LandlordOverdueItemDto>> GetLandlordOverdueAsync(int landlordId);
}
