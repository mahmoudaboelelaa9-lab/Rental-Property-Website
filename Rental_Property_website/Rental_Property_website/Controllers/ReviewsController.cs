using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Reviews;
using Rental_Property_website.Extensions;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Controllers;

[ApiController]
public class ReviewsController : ControllerBase
{
    private readonly IReviewService _reviewService;

    public ReviewsController(IReviewService reviewService)
    {
        _reviewService = reviewService;
    }

    [HttpGet("api/properties/{propertyId:int}/reviews")]
    [AllowAnonymous]
    public async Task<ActionResult<PropertyReviewsSummaryDto>> GetPropertyReviews(
        int propertyId,
        [FromQuery] PaginationParams pagination,
        CancellationToken ct)
        => Ok(await _reviewService.GetPropertyReviewsAsync(propertyId, pagination, ct));

    [HttpGet("api/reviews/tenant/mine")]
    [Authorize(Roles = "Tenant")]
    public async Task<ActionResult<TenantMyReviewsOverviewDto>> GetTenantMyReviews(CancellationToken ct)
        => Ok(await _reviewService.GetTenantMyReviewsOverviewAsync(User.GetRequiredUserId(), ct));

    [HttpPost("api/reviews/property")]
    [Authorize(Roles = "Tenant")]
    public async Task<ActionResult<PropertyReviewItemDto>> UpsertPropertyReview(
        [FromBody] UpsertPropertyReviewDto dto,
        CancellationToken ct)
        => Ok(await _reviewService.UpsertPropertyReviewAsync(User.GetRequiredUserId(), dto, ct));

    [HttpDelete("api/reviews/property/{propertyId:int}")]
    [Authorize(Roles = "Tenant")]
    public async Task<IActionResult> DeletePropertyReview(int propertyId, CancellationToken ct)
    {
        await _reviewService.DeletePropertyReviewAsync(User.GetRequiredUserId(), propertyId, ct);
        return Ok(new { message = "Property review deleted successfully." });
    }

    [HttpPost("api/reviews/landlord")]
    [Authorize(Roles = "Tenant")]
    public async Task<ActionResult<LandlordReviewItemDto>> UpsertLandlordReview(
        [FromBody] UpsertLandlordReviewDto dto,
        CancellationToken ct)
        => Ok(await _reviewService.UpsertLandlordReviewAsync(User.GetRequiredUserId(), dto, ct));

    [HttpDelete("api/reviews/landlord/{landlordId:int}")]
    [Authorize(Roles = "Tenant")]
    public async Task<IActionResult> DeleteLandlordReview(int landlordId, CancellationToken ct)
    {
        await _reviewService.DeleteLandlordReviewAsync(User.GetRequiredUserId(), landlordId, ct);
        return Ok(new { message = "Landlord review deleted successfully." });
    }

    [HttpGet("api/landlord/reviews")]
    [Authorize(Roles = "Landlord")]
    public async Task<ActionResult<LandlordReviewsDashboardDto>> GetLandlordReviews(
        [FromQuery] int? propertyId,
        [FromQuery] PaginationParams pagination,
        CancellationToken ct)
        => Ok(await _reviewService.GetLandlordReviewsDashboardAsync(User.GetRequiredUserId(), propertyId, pagination, ct));

    [HttpPost("api/reviews/tenant")]
    [Authorize(Roles = "Landlord")]
    public async Task<ActionResult<TenantReviewItemDto>> UpsertTenantReview(
        [FromBody] UpsertTenantReviewDto dto,
        CancellationToken ct)
        => Ok(await _reviewService.UpsertTenantReviewAsync(User.GetRequiredUserId(), dto, ct));

    [HttpDelete("api/reviews/tenant/{tenantId:int}")]
    [Authorize(Roles = "Landlord")]
    public async Task<IActionResult> DeleteTenantReview(int tenantId, CancellationToken ct)
    {
        await _reviewService.DeleteTenantReviewAsync(User.GetRequiredUserId(), tenantId, ct);
        return Ok(new { message = "Tenant review deleted successfully." });
    }

    [HttpGet("api/landlord/tenants/{tenantId:int}/reviews")]
    [Authorize(Roles = "Landlord")]
    public async Task<ActionResult<TenantReviewsSummaryDto>> GetTenantReviews(
        int tenantId,
        [FromQuery] PaginationParams pagination,
        CancellationToken ct)
        => Ok(await _reviewService.GetTenantReviewsForLandlordAsync(User.GetRequiredUserId(), tenantId, pagination, ct));
}
