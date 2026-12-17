using System.ComponentModel.DataAnnotations;

namespace Rental_Property_website.DTOs.Amenities;

public class AmenityDto
{
    public int AmenityId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public int PropertyCount { get; set; }
}

public class CreateAmenityDto
{
    [Required, MaxLength(100)]
    public string Name { get; set; } = string.Empty;

    [MaxLength(300)]
    public string? Description { get; set; }
}
