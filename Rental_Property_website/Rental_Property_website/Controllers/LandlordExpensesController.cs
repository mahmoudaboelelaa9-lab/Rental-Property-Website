using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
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
    public async Task<ActionResult<List<LandlordExpenseDto>>> GetMyExpenses(
        [FromQuery] string? category = null,
        [FromQuery] DateOnly? from = null,
        [FromQuery] DateOnly? to = null)
        => Ok(await _expenseService.GetMyExpensesAsync(User.GetRequiredUserId(), category, from, to));

    [HttpPost("expenses")]
    public async Task<ActionResult<LandlordExpenseDto>> CreateManualExpense([FromBody] CreateLandlordExpenseDto dto)
    {
        var created = await _expenseService.CreateManualExpenseAsync(User.GetRequiredUserId(), dto);
        return Created($"/api/landlord/expenses/{created.ExpenseId}", created);
    }

    [HttpPut("expenses/{id:int}")]
    public async Task<ActionResult<LandlordExpenseDto>> UpdateManualExpense(
        int id,
        [FromBody] UpdateLandlordExpenseDto dto)
        => Ok(await _expenseService.UpdateManualExpenseAsync(User.GetRequiredUserId(), id, dto));

    [HttpDelete("expenses/{id:int}")]
    public async Task<IActionResult> DeleteManualExpense(int id)
    {
        await _expenseService.DeleteManualExpenseAsync(User.GetRequiredUserId(), id);
        return NoContent();
    }

    [HttpGet("finance/summary")]
    public async Task<ActionResult<LandlordFinancialSummaryDto>> GetFinancialSummary(
        [FromQuery] DateOnly? from = null,
        [FromQuery] DateOnly? to = null)
        => Ok(await _expenseService.GetFinancialSummaryAsync(User.GetRequiredUserId(), from, to));
}
