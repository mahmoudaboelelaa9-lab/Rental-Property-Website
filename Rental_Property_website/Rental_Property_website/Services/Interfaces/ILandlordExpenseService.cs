using Rental_Property_website.DTOs.Expenses;

namespace Rental_Property_website.Services.Interfaces;

public interface ILandlordExpenseService
{
    Task<List<LandlordExpenseDto>> GetMyExpensesAsync(
        int landlordId,
        string? category = null,
        DateOnly? from = null,
        DateOnly? to = null);

    Task<LandlordExpenseDto> CreateManualExpenseAsync(int landlordId, CreateLandlordExpenseDto dto);
    Task<LandlordExpenseDto> UpdateManualExpenseAsync(int landlordId, int expenseId, UpdateLandlordExpenseDto dto);
    Task DeleteManualExpenseAsync(int landlordId, int expenseId);

    Task ValidateExpenseOwnershipAsync(
        int landlordId,
        int? orderId,
        int? maintenanceReqId,
        int? penaltyId);

    Task<LandlordFinancialSummaryDto> GetFinancialSummaryAsync(
        int landlordId,
        DateOnly? from = null,
        DateOnly? to = null);
}
