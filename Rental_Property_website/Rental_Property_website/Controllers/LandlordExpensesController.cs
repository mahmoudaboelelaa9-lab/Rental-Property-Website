using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Expenses;
using Rental_Property_website.Extensions;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Controllers
{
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
        {
            var landlordId = User.GetRequiredUserId();
            var paging = pagination ?? new PaginationParams();

            var expenses = await _expenseService.GetMyExpensesAsync(
                landlordId,
                category,
                from,
                to,
                paging,
                ct);

            return Ok(expenses);
        }

        [HttpPost("expenses")]
        public async Task<ActionResult<LandlordExpenseDto>> CreateManualExpense(
            [FromBody] CreateLandlordExpenseDto dto,
            CancellationToken ct)
        {
            var landlordId = User.GetRequiredUserId();
            var created = await _expenseService.CreateManualExpenseAsync(landlordId, dto, ct);

            return Created($"/api/landlord/expenses/{created.ExpenseId}", created);
        }

        [HttpPut("expenses/{id:int}")]
        public async Task<ActionResult<LandlordExpenseDto>> UpdateManualExpense(
            int id,
            [FromBody] UpdateLandlordExpenseDto dto,
            CancellationToken ct)
        {
            var landlordId = User.GetRequiredUserId();
            var updated = await _expenseService.UpdateManualExpenseAsync(landlordId, id, dto, ct);

            return Ok(updated);
        }

        [HttpDelete("expenses/{id:int}")]
        public async Task<IActionResult> DeleteManualExpense(int id, CancellationToken ct)
        {
            var landlordId = User.GetRequiredUserId();
            await _expenseService.DeleteManualExpenseAsync(landlordId, id, ct);

            return NoContent();
        }

        [HttpGet("finance/summary")]
        public async Task<ActionResult<LandlordFinancialSummaryDto>> GetFinancialSummary(
            [FromQuery] DateOnly? from = null,
            [FromQuery] DateOnly? to = null,
            CancellationToken ct = default)
        {
            var landlordId = User.GetRequiredUserId();
            var summary = await _expenseService.GetFinancialSummaryAsync(landlordId, from, to, ct);

            return Ok(summary);
        }
    }
}
