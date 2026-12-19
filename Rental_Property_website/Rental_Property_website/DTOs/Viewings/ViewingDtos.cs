using System.ComponentModel.DataAnnotations;
using Rental_Property_website.Validation;

namespace Rental_Property_website.DTOs.Viewings;

[FutureViewingDateTime(nameof(ViewingDate), nameof(ViewingTime), ErrorMessage = "Viewing date and time must be in the future.")]
public class CreateViewingDto
{
    [Required]
    [Range(1, int.MaxValue, ErrorMessage = "Invalid property ID.")]
    public int PropertyId { get; set; }

    [Required]
    public DateOnly ViewingDate { get; set; }

    [Required(ErrorMessage = "Viewing time is required."), MaxLength(20)]
    [ValidTimeOnly(ErrorMessage = "Invalid viewingTime format. Use HH:mm (e.g. 14:30).")]
    public string ViewingTime { get; set; } = string.Empty;

    [MaxLength(500)]
    public string? FeedbackNotes { get; set; }
}

public class UpdateViewingStatusDto
{
    [Required(ErrorMessage = "Viewing status is required."), MaxLength(30)]
    [AllowedStringValues("Scheduled", "Completed", "Cancelled", "No-Show", ErrorMessage = "Invalid status. Allowed: Scheduled, Completed, Cancelled, No-Show.")]
    public string Status { get; set; } = string.Empty;

    [MaxLength(500)]
    public string? FeedbackNotes { get; set; }
}

public class CancelViewingDto
{
    [MaxLength(500)]
    public string? FeedbackNotes { get; set; }
}

public class ViewingResponseDto
{
    public int TenantId { get; set; }
    public string TenantName { get; set; } = string.Empty;
    public string? TenantPhone { get; set; }
    public int PropertyId { get; set; }
    public string PropertyAddress { get; set; } = string.Empty;
    public string PropertyDistrict { get; set; } = string.Empty;
    public decimal PropertyPrice { get; set; }
    public int LandlordId { get; set; }
    public string LandlordName { get; set; } = string.Empty;
    public string? LandlordPhone { get; set; }
    public DateOnly ViewingDate { get; set; }
    public string ViewingTime { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public string? FeedbackNotes { get; set; }
}
