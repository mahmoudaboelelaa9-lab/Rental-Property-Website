using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Reviews;
using Rental_Property_website.Extensions;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Controllers
{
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
        {
            var summary = await _reviewService.GetPropertyReviewsAsync(propertyId, pagination, ct);

            return Ok(summary);
        }

        [HttpGet("api/reviews/tenant/mine")]
        [Authorize(Roles = "Tenant")]
        public async Task<ActionResult<TenantMyReviewsOverviewDto>> GetTenantMyReviews(CancellationToken ct)
        {
            var tenantId = User.GetRequiredUserId();
            var overview = await _reviewService.GetTenantMyReviewsOverviewAsync(tenantId, ct);

            return Ok(overview);
        }

        [HttpPost("api/reviews/property")]
        [Authorize(Roles = "Tenant")]
        public async Task<ActionResult<PropertyReviewItemDto>> UpsertPropertyReview(
            [FromBody] UpsertPropertyReviewDto dto,
            CancellationToken ct)
        {
            var tenantId = User.GetRequiredUserId();
            var review = await _reviewService.UpsertPropertyReviewAsync(tenantId, dto, ct);

            return Ok(review);
        }

        [HttpDelete("api/reviews/property/{propertyId:int}")]
        [Authorize(Roles = "Tenant")]
        public async Task<IActionResult> DeletePropertyReview(int propertyId, CancellationToken ct)
        {
            var tenantId = User.GetRequiredUserId();
            await _reviewService.DeletePropertyReviewAsync(tenantId, propertyId, ct);

            return Ok(new { message = "Property review deleted successfully." });
        }

        [HttpPost("api/reviews/landlord")]
        [Authorize(Roles = "Tenant")]
        public async Task<ActionResult<LandlordReviewItemDto>> UpsertLandlordReview(
            [FromBody] UpsertLandlordReviewDto dto,
            CancellationToken ct)
        {
            var tenantId = User.GetRequiredUserId();
            var review = await _reviewService.UpsertLandlordReviewAsync(tenantId, dto, ct);

            return Ok(review);
        }

        [HttpDelete("api/reviews/landlord/{landlordId:int}")]
        [Authorize(Roles = "Tenant")]
        public async Task<IActionResult> DeleteLandlordReview(int landlordId, CancellationToken ct)
        {
            var tenantId = User.GetRequiredUserId();
            await _reviewService.DeleteLandlordReviewAsync(tenantId, landlordId, ct);

            return Ok(new { message = "Landlord review deleted successfully." });
        }

        [HttpGet("api/landlord/reviews")]
        [Authorize(Roles = "Landlord")]
        public async Task<ActionResult<LandlordReviewsDashboardDto>> GetLandlordReviews(
            [FromQuery] int? propertyId,
            [FromQuery] PaginationParams pagination,
            CancellationToken ct)
        {
            var landlordId = User.GetRequiredUserId();
            var dashboard = await _reviewService.GetLandlordReviewsDashboardAsync(landlordId, propertyId, pagination, ct);

            return Ok(dashboard);
        }

        [HttpPost("api/reviews/tenant")]
        [Authorize(Roles = "Landlord")]
        public async Task<ActionResult<TenantReviewItemDto>> UpsertTenantReview(
            [FromBody] UpsertTenantReviewDto dto,
            CancellationToken ct)
        {
            var landlordId = User.GetRequiredUserId();
            var review = await _reviewService.UpsertTenantReviewAsync(landlordId, dto, ct);

            return Ok(review);
        }

        [HttpDelete("api/reviews/tenant/{tenantId:int}")]
        [Authorize(Roles = "Landlord")]
        public async Task<IActionResult> DeleteTenantReview(int tenantId, CancellationToken ct)
        {
            var landlordId = User.GetRequiredUserId();
            await _reviewService.DeleteTenantReviewAsync(landlordId, tenantId, ct);

            return Ok(new { message = "Tenant review deleted successfully." });
        }

        [HttpGet("api/landlord/tenants/{tenantId:int}/reviews")]
        [Authorize(Roles = "Landlord")]
        public async Task<ActionResult<TenantReviewsSummaryDto>> GetTenantReviews(
            int tenantId,
            [FromQuery] PaginationParams pagination,
            CancellationToken ct)
        {
            var landlordId = User.GetRequiredUserId();
            var summary = await _reviewService.GetTenantReviewsForLandlordAsync(landlordId, tenantId, pagination, ct);

            return Ok(summary);
        }
    }
}
