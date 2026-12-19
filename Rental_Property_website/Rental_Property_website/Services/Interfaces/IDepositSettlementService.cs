using Rental_Property_website.DTOs.Inspections;

namespace Rental_Property_website.Services.Interfaces
{
    public interface IDepositSettlementService
    {
        Task<DepositSettlementResultDto> FinalizeDepositSettlementAsync(
            int landlordId,
            int reportId,
            FinalizeDepositSettlementDto dto,
            CancellationToken ct = default);
    }
}
