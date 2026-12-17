using System.ComponentModel.DataAnnotations;
using Rental_Property_website.DTOs.Amenities;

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

    public string? Search { get; set; }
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
    [Required]
    public string Status { get; set; } = string.Empty;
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
