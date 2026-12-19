using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Expenses;

namespace Rental_Property_website.Services.Interfaces
{
    public interface ILandlordExpenseService
    {
        Task<PagedResult<LandlordExpenseDto>> GetMyExpensesAsync(
            int landlordId,
            string? category,
            DateOnly? from,
            DateOnly? to,
            PaginationParams paging,
            CancellationToken ct = default);

        Task<LandlordExpenseDto> CreateManualExpenseAsync(int landlordId, CreateLandlordExpenseDto dto, CancellationToken ct = default);
        Task<LandlordExpenseDto> UpdateManualExpenseAsync(int landlordId, int expenseId, UpdateLandlordExpenseDto dto, CancellationToken ct = default);
        Task DeleteManualExpenseAsync(int landlordId, int expenseId, CancellationToken ct = default);

        Task ValidateExpenseOwnershipAsync(
            int landlordId,
            int? orderId,
            int? maintenanceReqId,
            int? penaltyId,
            CancellationToken ct = default);

        Task<LandlordFinancialSummaryDto> GetFinancialSummaryAsync(
            int landlordId,
            DateOnly? from = null,
            DateOnly? to = null,
            CancellationToken ct = default);
    }
}
