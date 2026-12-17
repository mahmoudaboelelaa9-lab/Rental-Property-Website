using System.ComponentModel.DataAnnotations;
using Rental_Property_website.DTOs.Amenities;
using Rental_Property_website.DTOs.Common;

namespace Rental_Property_website.DTOs.Properties;

public class PropertyFilterDto
{
    public string? District { get; set; }

    [Range(0, 1000000, ErrorMessage = "Minimum price must be between 0 and 1,000,000 EGP.")]
    public decimal? MinPrice { get; set; }

    [Range(0, 1000000, ErrorMessage = "Maximum price must be between 0 and 1,000,000 EGP.")]
    public decimal? MaxPrice { get; set; }

    [Range(0, 20, ErrorMessage = "Minimum rooms must be between 0 and 20.")]
    public int? MinRooms { get; set; }

    [Range(1, int.MaxValue, ErrorMessage = "Invalid amenity ID.")]
    public int? AmenityId { get; set; }

    public string? AmenityIds { get; set; }

    public string? Search { get; set; }

    public string? SortBy { get; set; }

    public int Page { get; set; } = 1;

    public int PageSize { get; set; } = 12;

    public int SafePage => Math.Max(1, Page);

    public int SafePageSize => Math.Clamp(PageSize, 1, PaginationParams.MaxPageSize);
}

public class CreatePropertyDto
{
    [Required, MaxLength(255)]
    public string Address { get; set; } = string.Empty;

    [Required, MaxLength(100)]
    public string District { get; set; } = string.Empty;

    [Range(1, 20, ErrorMessage = "Rooms count must be between 1 and 20.")]
    public int RoomsCount { get; set; }

    [Range(1, 20, ErrorMessage = "Bathrooms count must be between 1 and 20.")]
    public int BathroomsCount { get; set; }

    [Range(1, 1000000, ErrorMessage = "Size must be between 1 and 1,000,000 m².")]
    public decimal Size { get; set; }

    [Range(1, 1000000, ErrorMessage = "Price must be between 1 and 1,000,000 EGP.")]
    public decimal Price { get; set; }

    [Range(1, 20, ErrorMessage = "Max occupants must be between 1 and 20.")]
    public int? MaxOccupants { get; set; }

    [MaxLength(500)]
    public string? Description { get; set; }

    public List<int> AmenityIds { get; set; } = new();
}

public class UpdatePropertyDto : CreatePropertyDto
{
    [MaxLength(30)]
    public string? Status { get; set; }
}

public class UpdatePropertyStatusDto
{
    [Required, MaxLength(30)]
    public string Status { get; set; } = string.Empty;
}

public class UpdatePropertyAmenitiesDto
{
    public List<int> AmenityIds { get; set; } = new();
}

public class ForceDelistPropertyDto
{
    [MaxLength(300)]
    public string? Reason { get; set; }
}

public class PropertyResponseDto
{
    public int PropertyId { get; set; }
    public int LandlordId { get; set; }
    public string LandlordName { get; set; } = string.Empty;
    public string LandlordUserName { get; set; } = string.Empty;
    public string? LandlordPhone { get; set; }
    public int? AdminId { get; set; }
    public string Address { get; set; } = string.Empty;
    public string District { get; set; } = string.Empty;
    public int RoomsCount { get; set; }
    public int BathroomsCount { get; set; }
    public decimal Size { get; set; }
    public decimal Price { get; set; }
    public int? MaxOccupants { get; set; }
    public string Status { get; set; } = string.Empty;
    public string? Description { get; set; }
    public decimal AvgRating { get; set; }
    public int ReviewCount { get; set; }
    public List<AmenityDto> Amenities { get; set; } = new();
}

public class ForceDelistResponseDto
{
    public string Message { get; set; } = string.Empty;
    public int CancelledViewingsCount { get; set; }
    public PropertyResponseDto Property { get; set; } = new();
}

public class FlaggedPropertyDto
{
    public int PropertyId { get; set; }
    public string Address { get; set; } = string.Empty;
    public string District { get; set; } = string.Empty;
    public decimal Price { get; set; }
    public string Status { get; set; } = string.Empty;
    public int LandlordId { get; set; }
    public string LandlordName { get; set; } = string.Empty;
    public string LandlordUserName { get; set; } = string.Empty;
    public int TotalComplaints { get; set; }
    public int OpenComplaints { get; set; }
    public DateTime? LatestComplaintAt { get; set; }
}
