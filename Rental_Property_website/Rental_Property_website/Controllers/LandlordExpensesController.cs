using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Expenses;
using Rental_Property_website.Extensions;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Controllers;

[Route("api/landlord")]
[ApiController]
[Authorize(Roles = "Landlord")]
public class LandlordExpensesController : ControllerBase
{
    private readonly ILandlordExpenseService _expenseService;

    public LandlordExpensesController(ILandlordExpenseService expenseService)
    {
        _expenseService = expenseService;
    }

    [HttpGet("expenses")]
    public async Task<ActionResult<PagedResult<LandlordExpenseDto>>> GetMyExpenses(
        [FromQuery] string? category = null,
        [FromQuery] DateOnly? from = null,
        [FromQuery] DateOnly? to = null,
        [FromQuery] PaginationParams? pagination = null,
        CancellationToken ct = default)
        => Ok(await _expenseService.GetMyExpensesAsync(
            User.GetRequiredUserId(),
            category,
            from,
            to,
            pagination ?? new PaginationParams(),
            ct));

    [HttpPost("expenses")]
    public async Task<ActionResult<LandlordExpenseDto>> CreateManualExpense([FromBody] CreateLandlordExpenseDto dto, CancellationToken ct)
    {
        var created = await _expenseService.CreateManualExpenseAsync(User.GetRequiredUserId(), dto, ct);
        return Created($"/api/landlord/expenses/{created.ExpenseId}", created);
    }

    [HttpPut("expenses/{id:int}")]
    public async Task<ActionResult<LandlordExpenseDto>> UpdateManualExpense(
        int id,
        [FromBody] UpdateLandlordExpenseDto dto,
        CancellationToken ct)
        => Ok(await _expenseService.UpdateManualExpenseAsync(User.GetRequiredUserId(), id, dto, ct));

    [HttpDelete("expenses/{id:int}")]
    public async Task<IActionResult> DeleteManualExpense(int id, CancellationToken ct)
    {
        await _expenseService.DeleteManualExpenseAsync(User.GetRequiredUserId(), id, ct);
        return NoContent();
    }

    [HttpGet("finance/summary")]
    public async Task<ActionResult<LandlordFinancialSummaryDto>> GetFinancialSummary(
        [FromQuery] DateOnly? from = null,
        [FromQuery] DateOnly? to = null,
        CancellationToken ct = default)
        => Ok(await _expenseService.GetFinancialSummaryAsync(User.GetRequiredUserId(), from, to, ct));
}
