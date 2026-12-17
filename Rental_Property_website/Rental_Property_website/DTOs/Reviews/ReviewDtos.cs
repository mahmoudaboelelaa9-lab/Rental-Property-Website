using Rental_Property_website.DTOs.Common;

namespace Rental_Property_website.DTOs.Reviews;

public class UpsertPropertyReviewDto
{
    public int PropertyId { get; set; }
    public int Rate { get; set; }
    public string? Comment { get; set; }
}

public class UpsertLandlordReviewDto
{
    public int LandlordId { get; set; }
    public int Rate { get; set; }
    public string? Comment { get; set; }
}

public class UpsertTenantReviewDto
{
    public int TenantId { get; set; }
    public int Rate { get; set; }
    public string? Comment { get; set; }
}

public class PropertyReviewItemDto
{
    public int TenantId { get; set; }
    public string TenantName { get; set; } = string.Empty;
    public int PropertyId { get; set; }
    public string PropertyAddress { get; set; } = string.Empty;
    public string District { get; set; } = string.Empty;
    public int Rate { get; set; }
    public string? Comment { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class PropertyReviewsSummaryDto
{
    public int PropertyId { get; set; }
    public string PropertyAddress { get; set; } = string.Empty;
    public decimal AvgRating { get; set; }
    public int ReviewCount { get; set; }
    public PagedResult<PropertyReviewItemDto> Reviews { get; set; } = new();
}

public class LandlordReviewItemDto
{
    public int TenantId { get; set; }
    public string TenantName { get; set; } = string.Empty;
    public int LandlordId { get; set; }
    public string LandlordName { get; set; } = string.Empty;
    public int Rate { get; set; }
    public string? Comment { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class TenantReviewItemDto
{
    public int LandlordId { get; set; }
    public string LandlordName { get; set; } = string.Empty;
    public int TenantId { get; set; }
    public string TenantName { get; set; } = string.Empty;
    public int Rate { get; set; }
    public string? Comment { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class EligiblePropertyReviewTargetDto
{
    public int PropertyId { get; set; }
    public string PropertyAddress { get; set; } = string.Empty;
    public string District { get; set; } = string.Empty;
    public int LandlordId { get; set; }
    public string LandlordName { get; set; } = string.Empty;
    public PropertyReviewItemDto? ExistingReview { get; set; }
}

public class EligibleLandlordReviewTargetDto
{
    public int LandlordId { get; set; }
    public string LandlordName { get; set; } = string.Empty;
    public string LandlordUserName { get; set; } = string.Empty;
    public LandlordReviewItemDto? ExistingReview { get; set; }
}

public class TenantMyReviewsOverviewDto
{
    public List<EligiblePropertyReviewTargetDto> EligibleProperties { get; set; } = new();
    public List<EligibleLandlordReviewTargetDto> EligibleLandlords { get; set; } = new();
    public List<PropertyReviewItemDto> PropertyReviews { get; set; } = new();
    public List<LandlordReviewItemDto> LandlordReviews { get; set; } = new();
}

public class LandlordPropertyOptionDto
{
    public int PropertyId { get; set; }
    public string Address { get; set; } = string.Empty;
    public string District { get; set; } = string.Empty;
    public decimal AvgRating { get; set; }
    public int ReviewCount { get; set; }
}

public class LandlordReviewsDashboardDto
{
    public int LandlordId { get; set; }
    public string LandlordName { get; set; } = string.Empty;
    public decimal LandlordAvgRating { get; set; }
    public int LandlordReviewCount { get; set; }
    public decimal OverallPropertyAvgRating { get; set; }
    public int TotalPropertyReviewsCount { get; set; }
    public List<LandlordPropertyOptionDto> Properties { get; set; } = new();
    public PagedResult<PropertyReviewItemDto> PropertyReviews { get; set; } = new();
    public List<LandlordReviewItemDto> LandlordReviews { get; set; } = new();
    public List<TenantReviewItemDto> MyTenantReviews { get; set; } = new();
}

public class TenantReviewsSummaryDto
{
    public int TenantId { get; set; }
    public string TenantName { get; set; } = string.Empty;
    public string TenantUserName { get; set; } = string.Empty;
    public decimal AvgRating { get; set; }
    public int ReviewCount { get; set; }
    public bool CanRate { get; set; }
    public TenantReviewItemDto? MyReview { get; set; }
    public PagedResult<TenantReviewItemDto> Reviews { get; set; } = new();
}
