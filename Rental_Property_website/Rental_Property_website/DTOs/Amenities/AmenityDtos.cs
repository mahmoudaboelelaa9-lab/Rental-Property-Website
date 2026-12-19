using System.ComponentModel.DataAnnotations;
using Rental_Property_website.Validation;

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
    [Required(ErrorMessage = "Amenity name is required."), TrimmedMinLength(2, ErrorMessage = "Amenity name must be at least 2 characters."), MaxLength(100, ErrorMessage = "Amenity name cannot exceed 100 characters.")]
    public string Name { get; set; } = string.Empty;

    [MaxLength(300, ErrorMessage = "Description cannot exceed 300 characters.")]
    public string? Description { get; set; }
}
