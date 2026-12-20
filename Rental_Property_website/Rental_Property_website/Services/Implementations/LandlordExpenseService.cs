using System.Data;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Rental_Property_website.Data;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Expenses;
using Rental_Property_website.Exceptions;
using Rental_Property_website.Models;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Services.Implementations
{
    public class LandlordExpenseService : ILandlordExpenseService
    {
        public const string DepositRefundDescriptionPrefix = "Security Deposit Refund (Move-Out Inspection):";

        private static readonly Dictionary<string, string> ValidCategories = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
        {
            ["Maintenance"] = "Maintenance",
            ["Service Order"] = "Service Order",
            ["Penalty"] = "Penalty",
            ["Other"] = "Other"
        };

        private readonly AppDbContext _context;
        private readonly ILogger<LandlordExpenseService> _logger;

        public LandlordExpenseService(AppDbContext context, ILogger<LandlordExpenseService> logger)
        {
            _context = context;
            _logger = logger;
        }

        public async Task<PagedResult<LandlordExpenseDto>> GetMyExpensesAsync(
            int landlordId,
            string? category,
            DateOnly? from,
            DateOnly? to,
            PaginationParams paging,
            CancellationToken ct = default)
        {
            await EnsureLandlordAsync(landlordId, ct);
            ValidateDateRange(from, to);

            var query = _context.Expenses
                .AsNoTracking()
                .Where(e => e.LandlordId == landlordId);

            if (!string.IsNullOrWhiteSpace(category))
            {
                var trimmedCategory = category.Trim();
                if (!ValidCategories.TryGetValue(trimmedCategory, out var normalizedCategory))
                {
                    throw new BadRequestException("Invalid expense category. Allowed: Maintenance, Service Order, Penalty, Other.");
                }

                query = query.Where(e => e.Category == normalizedCategory);
            }

            if (from.HasValue)
            {
                query = query.Where(e => e.ExpenseDate >= from.Value);
            }

            if (to.HasValue)
            {
                query = query.Where(e => e.ExpenseDate <= to.Value);
            }

            var totalCount = await query.CountAsync(ct);

            var items = await ProjectExpenses(query)
                .OrderByDescending(e => e.ExpenseDate)
                .ThenByDescending(e => e.ExpenseId)
                .Skip(paging.Skip)
                .Take(paging.PageSize)
                .ToListAsync(ct);

            return PagedResult<LandlordExpenseDto>.Create(items, totalCount, paging.PageNumber, paging.PageSize);
        }

        public async Task<LandlordExpenseDto> CreateManualExpenseAsync(
            int landlordId,
            CreateLandlordExpenseDto dto,
            CancellationToken ct = default)
        {
            await EnsureLandlordAsync(landlordId, ct);

            var validated = ValidateManualExpenseInput(dto.Amount, dto.ExpenseDate, dto.Description);

            var expense = new Expense
            {
                LandlordId = landlordId,
                Category = "Other",
                OrderId = null,
                MaintenanceReqId = null,
                PenaltyId = null,
                ExpenseDate = validated.ExpenseDate,
                Amount = validated.Amount,
                Description = validated.Description
            };

            _context.Expenses.Add(expense);
            await _context.SaveChangesAsync(ct);

            _logger.LogInformation(
                "Landlord {LandlordId} recorded manual Expense {ExpenseId} ({Amount} EGP).",
                landlordId,
                expense.ExpenseId,
                validated.Amount);

            return await LoadExpenseByIdAsync(expense.ExpenseId, ct);
        }

        public async Task<LandlordExpenseDto> UpdateManualExpenseAsync(
            int landlordId,
            int expenseId,
            UpdateLandlordExpenseDto dto,
            CancellationToken ct = default)
        {
            await EnsureLandlordAsync(landlordId, ct);

            var expense = await _context.Expenses
                .FirstOrDefaultAsync(e => e.ExpenseId == expenseId, ct);

            if (expense is null)
            {
                throw new NotFoundException("Expense record not found.");
            }

            if (expense.LandlordId != landlordId)
            {
                throw new ForbiddenException("Access denied. You can only manage your own property expenses.");
            }

            if (IsDepositRefundExpense(expense))
            {
                throw new BadRequestException("System-generated deposit refund expenses cannot be edited or deleted.");
            }

            if (expense.PenaltyId.HasValue)
            {
                throw new BadRequestException("System-generated penalty expenses are read-only and cannot be edited or deleted.");
            }

            if (!IsManualExpense(expense))
            {
                throw new BadRequestException($"System-generated '{expense.Category}' expenses are read-only and cannot be edited.");
            }

            var validated = ValidateManualExpenseInput(dto.Amount, dto.ExpenseDate, dto.Description);

            expense.Amount = validated.Amount;
            expense.ExpenseDate = validated.ExpenseDate;
            expense.Description = validated.Description;

            await _context.SaveChangesAsync(ct);

            _logger.LogInformation(
                "Landlord {LandlordId} updated manual Expense {ExpenseId}.",
                landlordId,
                expenseId);

            return await LoadExpenseByIdAsync(expense.ExpenseId, ct);
        }

        public async Task DeleteManualExpenseAsync(int landlordId, int expenseId, CancellationToken ct = default)
        {
            await EnsureLandlordAsync(landlordId, ct);

            var expense = await _context.Expenses
                .FirstOrDefaultAsync(e => e.ExpenseId == expenseId, ct);

            if (expense is null)
            {
                throw new NotFoundException("Expense record not found.");
            }

            if (expense.LandlordId != landlordId)
            {
                throw new ForbiddenException("Access denied. You can only delete your own property expenses.");
            }

            if (IsDepositRefundExpense(expense))
            {
                throw new BadRequestException("System-generated deposit refund expenses cannot be edited or deleted.");
            }

            if (expense.PenaltyId.HasValue)
            {
                throw new BadRequestException("System-generated penalty expenses are read-only and cannot be edited or deleted.");
            }

            if (!IsManualExpense(expense))
            {
                throw new BadRequestException($"System-generated '{expense.Category}' expenses are read-only and cannot be deleted.");
            }

            _context.Expenses.Remove(expense);
            await _context.SaveChangesAsync(ct);

            _logger.LogInformation(
                "Landlord {LandlordId} deleted manual Expense {ExpenseId}.",
                landlordId,
                expenseId);
        }

        public async Task ValidateExpenseOwnershipAsync(
            int landlordId,
            int? orderId,
            int? maintenanceReqId,
            int? penaltyId,
            CancellationToken ct = default)
        {
            await EnsureLandlordAsync(landlordId, ct);

            if (orderId.HasValue)
            {
                var orderLandlordId = await _context.ServiceOrders
                    .AsNoTracking()
                    .Where(o => o.OrderId == orderId.Value)
                    .Select(o => (int?)o.LandlordId)
                    .FirstOrDefaultAsync(ct);

                if (!orderLandlordId.HasValue)
                {
                    throw new NotFoundException("Referenced service order was not found.");
                }

                if (orderLandlordId.Value != landlordId)
                {
                    throw new ForbiddenException("Referenced service order does not belong to this landlord.");
                }
            }

            if (maintenanceReqId.HasValue)
            {
                var maintLandlordId = await _context.MaintenanceRequests
                    .AsNoTracking()
                    .Where(m => m.ReqId == maintenanceReqId.Value)
                    .Select(m => (int?)m.Lease.Application.Property.LandlordId)
                    .FirstOrDefaultAsync(ct);

                if (!maintLandlordId.HasValue)
                {
                    throw new NotFoundException("Referenced maintenance request or lease was not found.");
                }

                if (maintLandlordId.Value != landlordId)
                {
                    throw new ForbiddenException("Referenced maintenance request does not belong to this landlord.");
                }
            }

            if (penaltyId.HasValue)
            {
                var penaltyLandlordId = await _context.Penalties
                    .AsNoTracking()
                    .Where(p => p.PenaltyId == penaltyId.Value)
                    .Select(p => p.LandlordId)
                    .FirstOrDefaultAsync(ct);

                if (!penaltyLandlordId.HasValue || penaltyLandlordId.Value != landlordId)
                {
                    throw new ForbiddenException("Referenced penalty does not belong to this landlord.");
                }
            }
        }

        public async Task<LandlordFinancialSummaryDto> GetFinancialSummaryAsync(
            int landlordId,
            DateOnly? from = null,
            DateOnly? to = null,
            CancellationToken ct = default)
        {
            await EnsureLandlordAsync(landlordId, ct);
            ValidateDateRange(from, to);

            var landlordParam = new SqlParameter("@Landlord_ID", SqlDbType.Int)
            {
                Value = landlordId
            };

            var fromParam = new SqlParameter("@From_Date", SqlDbType.Date)
            {
                Value = from.HasValue ? from.Value.ToDateTime(TimeOnly.MinValue) : DBNull.Value
            };

            var toParam = new SqlParameter("@To_Date", SqlDbType.Date)
            {
                Value = to.HasValue ? to.Value.ToDateTime(TimeOnly.MinValue) : DBNull.Value
            };

            LandlordFinancialSummaryRowDto spSummary;
            try
            {
                var summaryRows = await _context.Database
                    .SqlQueryRaw<LandlordFinancialSummaryRowDto>(
                        "EXEC [dbo].[sp_Landlord_GetFinancialSummary] @Landlord_ID, @From_Date, @To_Date",
                        landlordParam,
                        fromParam,
                        toParam)
                    .ToListAsync(ct);

                spSummary = summaryRows.FirstOrDefault() ?? new LandlordFinancialSummaryRowDto();
            }
            catch (SqlException ex) when (ex.Number == 2812)
            {
                _logger.LogWarning(
                    "Stored procedure dbo.sp_Landlord_GetFinancialSummary was not found (SQL error {SqlNumber}). Falling back to EF Core summary aggregation.",
                    ex.Number);

                spSummary = await ComputeFinancialSummaryFallbackAsync(landlordId, from, to, ct);
            }

            var expenseQuery = _context.Expenses
                .AsNoTracking()
                .Where(e => e.LandlordId == landlordId);

            if (from.HasValue)
            {
                expenseQuery = expenseQuery.Where(e => e.ExpenseDate >= from.Value);
            }

            if (to.HasValue)
            {
                expenseQuery = expenseQuery.Where(e => e.ExpenseDate <= to.Value);
            }

            var rawBreakdown = await expenseQuery
                .GroupBy(e => e.Category)
                .Select(g => new
                {
                    Category = g.Key,
                    Count = g.Count(),
                    TotalAmount = g.Sum(x => x.Amount),
                    AverageAmount = g.Average(x => x.Amount),
                    MinAmount = g.Min(x => x.Amount),
                    MaxAmount = g.Max(x => x.Amount)
                })
                .OrderByDescending(x => x.TotalAmount)
                .ToListAsync(ct);

            var totalExpenseSum = rawBreakdown.Sum(x => x.TotalAmount);
            var totalExpenseCount = rawBreakdown.Sum(x => x.Count);

            var breakdown = new List<ExpenseCategoryBreakdownDto>();
            foreach (var item in rawBreakdown)
            {
                var sharePercent = 0m;
                if (totalExpenseSum > 0m)
                {
                    sharePercent = decimal.Round((item.TotalAmount / totalExpenseSum) * 100m, 1);
                }

                breakdown.Add(new ExpenseCategoryBreakdownDto
                {
                    Category = item.Category,
                    Count = item.Count,
                    TotalAmount = decimal.Round(item.TotalAmount, 2),
                    AverageAmount = decimal.Round(item.AverageAmount, 2),
                    MinAmount = decimal.Round(item.MinAmount, 2),
                    MaxAmount = decimal.Round(item.MaxAmount, 2),
                    SharePercent = sharePercent
                });
            }

            return new LandlordFinancialSummaryDto
            {
                FromDate = from,
                ToDate = to,
                TotalRentCollected = spSummary.TotalRentCollected,
                TotalOverdueBalance = spSummary.TotalOverdueBalance,
                TotalExpenses = spSummary.TotalExpenses,
                NetIncome = spSummary.NetIncome,
                ExpenseCount = totalExpenseCount,
                CategoryBreakdown = breakdown
            };
        }

        private async Task<LandlordFinancialSummaryRowDto> ComputeFinancialSummaryFallbackAsync(
            int landlordId,
            DateOnly? from,
            DateOnly? to,
            CancellationToken ct)
        {
            var payQuery = _context.RentPayments
                .AsNoTracking()
                .Where(p => p.Status == "Completed" && p.Invoice.Lease.Application.Property.LandlordId == landlordId);

            if (from.HasValue)
            {
                payQuery = payQuery.Where(p => p.PaymentDate >= from.Value);
            }

            if (to.HasValue)
            {
                payQuery = payQuery.Where(p => p.PaymentDate <= to.Value);
            }

            var rentCollected = await payQuery.SumAsync(p => (decimal?)p.AmountPaid, ct) ?? 0m;

            var expQuery = _context.Expenses
                .AsNoTracking()
                .Where(e => e.LandlordId == landlordId);

            if (from.HasValue)
            {
                expQuery = expQuery.Where(e => e.ExpenseDate >= from.Value);
            }

            if (to.HasValue)
            {
                expQuery = expQuery.Where(e => e.ExpenseDate <= to.Value);
            }

            var totalExpenses = await expQuery.SumAsync(e => (decimal?)e.Amount, ct) ?? 0m;

            var todayLocal = AppClock.LocalToday;
            var overdueQuery = _context.Invoices
                .AsNoTracking()
                .Where(i =>
                    i.Lease.Application.Property.LandlordId == landlordId
                    && (i.Status == "Overdue" || ((i.Status == "Unpaid" || i.Status == "Partially Paid") && i.DueDate < todayLocal)));

            if (from.HasValue)
            {
                overdueQuery = overdueQuery.Where(i => i.DueDate >= from.Value);
            }

            if (to.HasValue)
            {
                overdueQuery = overdueQuery.Where(i => i.DueDate <= to.Value);
            }

            var overdueRows = await overdueQuery
                .Select(i => new
                {
                    i.AmountToPay,
                    Paid = i.RentPayments.Where(p => p.Status == "Completed").Sum(p => (decimal?)p.AmountPaid) ?? 0m
                })
                .ToListAsync(ct);

            var overdueBalance = overdueRows.Sum(i => Math.Max(0m, i.AmountToPay - i.Paid));

            return new LandlordFinancialSummaryRowDto
            {
                TotalRentCollected = decimal.Round(rentCollected, 2),
                TotalOverdueBalance = decimal.Round(overdueBalance, 2),
                TotalExpenses = decimal.Round(totalExpenses, 2),
                NetIncome = decimal.Round(rentCollected - totalExpenses, 2)
            };
        }

        private async Task EnsureLandlordAsync(int landlordId, CancellationToken ct)
        {
            var isLandlord = await _context.Landlords
                .AsNoTracking()
                .AnyAsync(l => l.UserId == landlordId, ct);

            if (!isLandlord)
            {
                throw new ForbiddenException("Access denied. Expenses and financial summaries are strictly for Landlords only.");
            }
        }

        private static void ValidateDateRange(DateOnly? from, DateOnly? to)
        {
            if (from.HasValue && to.HasValue && from.Value > to.Value)
            {
                throw new BadRequestException("Start date ('from') cannot be after end date ('to').");
            }
        }

        private static bool IsDepositRefundExpense(Expense expense)
        {
            if (!expense.Category.Equals("Other", StringComparison.OrdinalIgnoreCase))
            {
                return false;
            }

            if (string.IsNullOrWhiteSpace(expense.Description))
            {
                return false;
            }

            return expense.Description
                .TrimStart()
                .StartsWith(DepositRefundDescriptionPrefix, StringComparison.OrdinalIgnoreCase);
        }

        private static bool IsManualExpense(Expense expense)
        {
            if (!expense.Category.Equals("Other", StringComparison.OrdinalIgnoreCase))
            {
                return false;
            }

            if (expense.OrderId.HasValue || expense.MaintenanceReqId.HasValue || expense.PenaltyId.HasValue)
            {
                return false;
            }

            if (IsDepositRefundExpense(expense))
            {
                return false;
            }

            return true;
        }

        private static ValidatedManualExpense ValidateManualExpenseInput(
            decimal amount,
            DateOnly? rawDate,
            string rawDescription)
        {
            if (amount < 0.01m || amount > 1000000m)
            {
                throw new BadRequestException("Expense amount must be between 0.01 and 1,000,000 EGP.");
            }

            var description = rawDescription?.Trim() ?? string.Empty;
            if (description.Length < 3 || description.Length > 500)
            {
                throw new BadRequestException("Expense description must be between 3 and 500 characters.");
            }

            var today = AppClock.LocalToday;
            var expenseDate = rawDate ?? today;

            if (expenseDate < new DateOnly(2000, 1, 1) || expenseDate > today.AddDays(1))
            {
                throw new BadRequestException($"Expense date must be between 2000-01-01 and {today.AddDays(1):yyyy-MM-dd}.");
            }

            return new ValidatedManualExpense
            {
                Amount = amount,
                ExpenseDate = expenseDate,
                Description = description
            };
        }

        private async Task<LandlordExpenseDto> LoadExpenseByIdAsync(int expenseId, CancellationToken ct)
        {
            var query = _context.Expenses
                .AsNoTracking()
                .Where(e => e.ExpenseId == expenseId);

            var dto = await ProjectExpenses(query).FirstOrDefaultAsync(ct);

            if (dto is null)
            {
                throw new NotFoundException("Expense record not found.");
            }

            return dto;
        }

        private static IQueryable<LandlordExpenseDto> ProjectExpenses(IQueryable<Expense> query)
        {
            return query.Select(e => new LandlordExpenseDto
            {
                ExpenseId = e.ExpenseId,
                LandlordId = e.LandlordId,
                LandlordName = e.Landlord.User.Fname + " " + e.Landlord.User.Lname,
                ExpenseDate = e.ExpenseDate,
                Amount = e.Amount,
                Category = e.Category,
                Description = e.Description,
                OrderId = e.OrderId,
                OrderSummary = e.Order != null
                    ? string.Join(", ", e.Order.OrderItems.Select(oi => oi.Package.Title + " x" + oi.Quantity))
                    : null,
                MaintenanceReqId = e.MaintenanceReqId,
                MaintenanceSummary = e.MaintenanceReq != null
                    ? e.MaintenanceReq.Lease.Application.Property.Address + " — " + e.MaintenanceReq.Description
                    : null,
                PenaltyId = e.PenaltyId,
                PenaltyReason = e.Penalty != null ? e.Penalty.Reason : null,
                IsManual = e.Category == "Other"
                    && e.OrderId == null
                    && e.MaintenanceReqId == null
                    && e.PenaltyId == null
                    && (e.Description == null || !e.Description.StartsWith(DepositRefundDescriptionPrefix))
            });
        }

        private sealed class ValidatedManualExpense
        {
            public decimal Amount { get; set; }
            public DateOnly ExpenseDate { get; set; }
            public string Description { get; set; } = string.Empty;
        }
    }
}
