using System.ComponentModel.DataAnnotations;
using Rental_Property_website.Validation;

namespace Rental_Property_website.DTOs.Leases;

[DateOnlyRange(nameof(StartDate), nameof(EndDate), ErrorMessage = "End date must be after start date.")]
public class UpdateLeaseDto
{
    public DateOnly? StartDate { get; set; }

    [Required(ErrorMessage = "End date is required.")]
    public DateOnly? EndDate { get; set; }

    [Range(typeof(decimal), "0", "1000000", ParseLimitsInInvariantCulture = true, ErrorMessage = "Security deposit must be between 0 and 1,000,000 EGP.")]
    public decimal SecurityDeposit { get; set; }

    [MaxLength(1000)]
    public string? TermsAndConditions { get; set; }
}

public class AddOccupantDto
{
    [Required(ErrorMessage = "First name is required."), MaxLength(50, ErrorMessage = "First name cannot exceed 50 characters.")]
    public string Fname { get; set; } = string.Empty;

    [Required(ErrorMessage = "Last name is required."), MaxLength(50, ErrorMessage = "Last name cannot exceed 50 characters.")]
    public string Lname { get; set; } = string.Empty;

    [MaxLength(50)]
    [AllowedStringValues("Spouse", "Child", "Son", "Daughter", "Sibling", "Parent", ErrorMessage = "Invalid relationship. Allowed values: Spouse, Child, Son, Daughter, Sibling, Parent.")]
    public string? Relationship { get; set; }

    [LocalDateOnlyBounds(MinDate = "1900-01-01", MaxIsToday = true, ErrorMessage = "Date of birth must be between 1900-01-01 and today.")]
    public DateOnly? DateOfBirth { get; set; }
}

public class LeaseSummaryDto
{
    public int LeaseId { get; set; }
    public int ApplicationId { get; set; }
    public DateOnly StartDate { get; set; }
    public DateOnly EndDate { get; set; }
    public decimal? SecurityDeposit { get; set; }
    public string? TermsAndConditions { get; set; }
    public string Status { get; set; } = string.Empty;
    public decimal? MonthlyRent { get; set; }
    public string TenantName { get; set; } = string.Empty;
    public string LandlordName { get; set; } = string.Empty;
    public string PropertyAddress { get; set; } = string.Empty;
    public string PropertyDistrict { get; set; } = string.Empty;
    public int OccupantsCount { get; set; }
}

public class LeasePropertyDto
{
    public int PropertyId { get; set; }
    public int LandlordId { get; set; }
    public string LandlordName { get; set; } = string.Empty;
    public string Address { get; set; } = string.Empty;
    public string District { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public int? MaxOccupants { get; set; }
}

public class LeaseOccupantDto
{
    public int OccupantNo { get; set; }
    public string Fname { get; set; } = string.Empty;
    public string Lname { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public string? Relationship { get; set; }
    public DateOnly? DateOfBirth { get; set; }
    public int? Age { get; set; }
}

public class LeaseDetailDto
{
    public int LeaseId { get; set; }
    public int ApplicationId { get; set; }
    public DateOnly StartDate { get; set; }
    public DateOnly EndDate { get; set; }
    public decimal? SecurityDeposit { get; set; }
    public string? TermsAndConditions { get; set; }
    public string Status { get; set; } = string.Empty;
    public decimal? MonthlyRent { get; set; }
    public int TenantId { get; set; }
    public string TenantName { get; set; } = string.Empty;
    public LeasePropertyDto Property { get; set; } = new();
    public List<LeaseOccupantDto> Occupants { get; set; } = new();
}

public class UpdateLeaseResponseDto
{
    public string Message { get; set; } = string.Empty;
    public int LeaseId { get; set; }
    public DateOnly StartDate { get; set; }
    public DateOnly EndDate { get; set; }
    public decimal? SecurityDeposit { get; set; }
    public string? TermsAndConditions { get; set; }
    public string Status { get; set; } = string.Empty;
}

public class TerminateLeaseResponseDto
{
    public string Message { get; set; } = string.Empty;
    public int LeaseId { get; set; }
    public string Status { get; set; } = string.Empty;
    public string PropertyStatus { get; set; } = string.Empty;
}
