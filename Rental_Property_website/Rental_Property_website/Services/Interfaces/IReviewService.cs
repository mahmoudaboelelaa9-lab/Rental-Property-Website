using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Reviews;

namespace Rental_Property_website.Services.Interfaces
{
    public interface IReviewService
    {
        Task<PropertyReviewsSummaryDto> GetPropertyReviewsAsync(
            int propertyId,
            PaginationParams pagination,
            CancellationToken ct = default);

        Task<TenantMyReviewsOverviewDto> GetTenantMyReviewsOverviewAsync(
            int tenantId,
            CancellationToken ct = default);

        Task<PropertyReviewItemDto> UpsertPropertyReviewAsync(
            int tenantId,
            UpsertPropertyReviewDto dto,
            CancellationToken ct = default);

        Task DeletePropertyReviewAsync(
            int tenantId,
            int propertyId,
            CancellationToken ct = default);

        Task<LandlordReviewItemDto> UpsertLandlordReviewAsync(
            int tenantId,
            UpsertLandlordReviewDto dto,
            CancellationToken ct = default);

        Task DeleteLandlordReviewAsync(
            int tenantId,
            int landlordId,
            CancellationToken ct = default);

        Task<LandlordReviewsDashboardDto> GetLandlordReviewsDashboardAsync(
            int landlordId,
            int? propertyId,
            PaginationParams pagination,
            CancellationToken ct = default);

        Task<TenantReviewItemDto> UpsertTenantReviewAsync(
            int landlordId,
            UpsertTenantReviewDto dto,
            CancellationToken ct = default);

        Task DeleteTenantReviewAsync(
            int landlordId,
            int tenantId,
            CancellationToken ct = default);

        Task<TenantReviewsSummaryDto> GetTenantReviewsForLandlordAsync(
            int landlordId,
            int tenantId,
            PaginationParams pagination,
            CancellationToken ct = default);
    }
}
