using System.ComponentModel.DataAnnotations;

namespace Rental_Property_website.DTOs.Applications;

public class CreateApplicationDto
{
    [Range(1, int.MaxValue, ErrorMessage = "Invalid property ID.")]
    public int PropertyId { get; set; }

    [MaxLength(500)]
    public string? Notes { get; set; }

    public DateOnly? MoveInDate { get; set; }

    [Range(1, 1000000, ErrorMessage = "Monthly rent must be between 1 and 1,000,000 EGP.")]
    public decimal? MonthlyRent { get; set; }
}

public class DecideApplicationDto
{
    public bool IsApproved { get; set; }

    public DateOnly? StartDate { get; set; }

    public DateOnly? EndDate { get; set; }

    [MaxLength(500)]
    public string? Notes { get; set; }

    [Range(0, 1000000, ErrorMessage = "Security deposit must be between 0 and 1,000,000 EGP.")]
    public decimal? SecurityDeposit { get; set; }

    [MaxLength(1000)]
    public string? TermsAndConditions { get; set; }
}

public class ApplicationResponseDto
{
    public int ApplicationId { get; set; }
    public int TenantId { get; set; }
    public string TenantName { get; set; } = string.Empty;
    public decimal? TenantAvgRating { get; set; }
    public int TenantReviewCount { get; set; }
    public int PropertyId { get; set; }
    public string PropertyAddress { get; set; } = string.Empty;
    public string PropertyDistrict { get; set; } = string.Empty;
    public DateOnly ApplicationDate { get; set; }
    public DateOnly? MoveInDate { get; set; }
    public decimal? MonthlyRent { get; set; }
    public string Status { get; set; } = string.Empty;
    public string? Notes { get; set; }
    public int? LeaseId { get; set; }
}

public class CreatedLeaseBriefDto
{
    public int LeaseId { get; set; }
    public int ApplicationId { get; set; }
    public DateOnly StartDate { get; set; }
    public DateOnly EndDate { get; set; }
    public decimal? SecurityDeposit { get; set; }
    public string? TermsAndConditions { get; set; }
    public string Status { get; set; } = string.Empty;
}

public class DecideApplicationResponseDto
{
    public string Message { get; set; } = string.Empty;
    public int ApplicationId { get; set; }
    public string Status { get; set; } = string.Empty;
    public string? Notes { get; set; }
    public int CancelledViewingsCount { get; set; }
    public CreatedLeaseBriefDto? Lease { get; set; }
}

public class CancelApplicationResponseDto
{
    public string Message { get; set; } = string.Empty;
    public int ApplicationId { get; set; }
    public string Status { get; set; } = string.Empty;
    public string? Notes { get; set; }
}
