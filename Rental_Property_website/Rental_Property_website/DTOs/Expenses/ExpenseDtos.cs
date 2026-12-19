using System.ComponentModel.DataAnnotations;
using Rental_Property_website.Validation;

namespace Rental_Property_website.DTOs.Expenses;

public class LandlordExpenseDto
{
    public int ExpenseId { get; set; }
    public int LandlordId { get; set; }
    public string LandlordName { get; set; } = string.Empty;
    public DateOnly ExpenseDate { get; set; }
    public decimal Amount { get; set; }
    public string Category { get; set; } = string.Empty;
    public string? Description { get; set; }
    public int? OrderId { get; set; }
    public string? OrderSummary { get; set; }
    public int? MaintenanceReqId { get; set; }
    public string? MaintenanceSummary { get; set; }
    public int? PenaltyId { get; set; }
    public string? PenaltyReason { get; set; }
    public bool IsManual { get; set; }
}

public class CreateLandlordExpenseDto
{
    [Range(typeof(decimal), "0.01", "1000000", ParseLimitsInInvariantCulture = true, ErrorMessage = "Expense amount must be between 0.01 and 1,000,000 EGP.")]
    public decimal Amount { get; set; }

    [LocalDateOnlyBounds(MinDate = "2000-01-01", MaxIsToday = true, MaxOffsetDays = 1, ErrorMessage = "Expense date must be between 2000-01-01 and tomorrow.")]
    public DateOnly? ExpenseDate { get; set; }

    [Required(ErrorMessage = "Expense description is required."), TrimmedMinLength(3, ErrorMessage = "Expense description must be at least 3 characters."), MaxLength(500)]
    public string Description { get; set; } = string.Empty;
}

public class UpdateLandlordExpenseDto
{
    [Range(typeof(decimal), "0.01", "1000000", ParseLimitsInInvariantCulture = true, ErrorMessage = "Expense amount must be between 0.01 and 1,000,000 EGP.")]
    public decimal Amount { get; set; }

    [LocalDateOnlyBounds(MinDate = "2000-01-01", MaxIsToday = true, MaxOffsetDays = 1, ErrorMessage = "Expense date must be between 2000-01-01 and tomorrow.")]
    public DateOnly? ExpenseDate { get; set; }

    [Required(ErrorMessage = "Expense description is required."), TrimmedMinLength(3, ErrorMessage = "Expense description must be at least 3 characters."), MaxLength(500)]
    public string Description { get; set; } = string.Empty;
}

public class LandlordFinancialSummaryRowDto
{
    public decimal TotalRentCollected { get; set; }
    public decimal TotalOverdueBalance { get; set; }
    public decimal TotalExpenses { get; set; }
    public decimal NetIncome { get; set; }
}

public class ExpenseCategoryBreakdownDto
{
    public string Category { get; set; } = string.Empty;
    public int Count { get; set; }
    public decimal TotalAmount { get; set; }
    public decimal AverageAmount { get; set; }
    public decimal MinAmount { get; set; }
    public decimal MaxAmount { get; set; }
    public decimal SharePercent { get; set; }
}

public class LandlordFinancialSummaryDto
{
    public DateOnly? FromDate { get; set; }
    public DateOnly? ToDate { get; set; }
    public decimal TotalRentCollected { get; set; }
    public decimal TotalOverdueBalance { get; set; }
    public decimal TotalExpenses { get; set; }
    public decimal NetIncome { get; set; }
    public int ExpenseCount { get; set; }
    public List<ExpenseCategoryBreakdownDto> CategoryBreakdown { get; set; } = new();
}
