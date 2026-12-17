using System.ComponentModel.DataAnnotations;

namespace Rental_Property_website.DTOs.Viewings;

public class CreateViewingDto
{
    [Required]
    [Range(1, int.MaxValue, ErrorMessage = "Invalid property ID.")]
    public int PropertyId { get; set; }

    [Required]
    public DateOnly ViewingDate { get; set; }

    [Required, MaxLength(20)]
    public string ViewingTime { get; set; } = string.Empty;

    [MaxLength(500)]
    public string? FeedbackNotes { get; set; }
}

public class UpdateViewingStatusDto
{
    [Required, MaxLength(30)]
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
