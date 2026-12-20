using Rental_Property_website.DTOs.Leases;
using Rental_Property_website.DTOs.Reviews;

namespace Rental_Property_website.DTOs.Tenants;

public class LandlordTenantDirectoryItemDto
{
    public int TenantId { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string UserName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string? Phone { get; set; }
    public bool IsCurrentTenant { get; set; }
    public int TotalLeases { get; set; }
    public int ActiveLeases { get; set; }
    public string? LatestPropertyAddress { get; set; }
    public string? LatestPropertyDistrict { get; set; }
    public DateOnly? LatestLeaseStartDate { get; set; }
    public DateOnly? LatestLeaseEndDate { get; set; }
    public decimal AvgRating { get; set; }
    public int ReviewCount { get; set; }
    public int? MyRating { get; set; }
}

public class LandlordTenantLeaseHistoryItemDto
{
    public int LeaseId { get; set; }
    public int PropertyId { get; set; }
    public string PropertyAddress { get; set; } = string.Empty;
    public string District { get; set; } = string.Empty;
    public DateOnly StartDate { get; set; }
    public DateOnly EndDate { get; set; }
    public decimal? MonthlyRent { get; set; }
    public decimal? SecurityDeposit { get; set; }
    public string Status { get; set; } = string.Empty;
    public decimal TotalBilled { get; set; }
    public decimal TotalPaid { get; set; }
    public decimal OverdueBalance { get; set; }
    public List<LeaseOccupantDto> Occupants { get; set; } = new();
}

public class LandlordTenantDetailDto
{
    public int TenantId { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string UserName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string? Phone { get; set; }
    public DateOnly? DateOfBirth { get; set; }
    public int? Age { get; set; }
    public bool IsBanned { get; set; }
    public bool IsPermanentBan { get; set; }
    public DateTime? BanEndAt { get; set; }
    public decimal AvgRating { get; set; }
    public int ReviewCount { get; set; }
    public bool CanRate { get; set; }
    public TenantReviewItemDto? MyReview { get; set; }
    public List<TenantReviewItemDto> Reviews { get; set; } = new();
    public List<LandlordTenantLeaseHistoryItemDto> Leases { get; set; } = new();
}
