using FluentValidation;
using Rental_Property_website.DTOs.Amenities;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Properties;

namespace Rental_Property_website.Validators;

public sealed class CreateAmenityDtoValidator : AbstractValidator<CreateAmenityDto>
{
    public CreateAmenityDtoValidator()
    {
        RuleFor(x => x.Name)
            .NotEmpty().WithMessage("Amenity name is required.")
            .Must(v => !string.IsNullOrWhiteSpace(v) && v.Trim().Length >= 2)
            .WithMessage("Amenity name must be at least 2 characters.")
            .MaximumLength(100).WithMessage("Amenity name cannot exceed 100 characters.");

        RuleFor(x => x.Description)
            .MaximumLength(300).WithMessage("Description cannot exceed 300 characters.")
            .When(x => !string.IsNullOrWhiteSpace(x.Description));
    }
}

public sealed class PropertyFilterDtoValidator : AbstractValidator<PropertyFilterDto>
{
    private static readonly HashSet<string> AllowedSortBy = new(StringComparer.OrdinalIgnoreCase)
    {
        "rating", "price_asc", "price_desc", "newest"
    };

    public PropertyFilterDtoValidator()
    {
        RuleFor(x => x.MinPrice)
            .InclusiveBetween(0m, 1_000_000m)
            .When(x => x.MinPrice.HasValue)
            .WithMessage("Minimum price must be between 0 and 1,000,000 EGP.");

        RuleFor(x => x.MaxPrice)
            .InclusiveBetween(0m, 1_000_000m)
            .When(x => x.MaxPrice.HasValue)
            .WithMessage("Maximum price must be between 0 and 1,000,000 EGP.");

        RuleFor(x => x)
            .Must(x => !x.MinPrice.HasValue || !x.MaxPrice.HasValue || x.MinPrice.Value <= x.MaxPrice.Value)
            .WithMessage("Minimum price cannot be greater than maximum price.");

        RuleFor(x => x.MinRooms)
            .InclusiveBetween(0, 20)
            .When(x => x.MinRooms.HasValue)
            .WithMessage("Minimum rooms must be between 0 and 20.");

        RuleFor(x => x.Page)
            .GreaterThanOrEqualTo(1)
            .WithMessage("Page number must be at least 1.");

        RuleFor(x => x.PageSize)
            .InclusiveBetween(1, PaginationParams.MaxPageSize)
            .WithMessage($"Page size must be between 1 and {PaginationParams.MaxPageSize}.");

        RuleFor(x => x.SortBy)
            .Must(s => string.IsNullOrWhiteSpace(s) || AllowedSortBy.Contains(s.Trim()))
            .WithMessage("Invalid sortBy option. Allowed: rating, price_asc, price_desc, newest.");
    }
}

public sealed class UpdatePropertyStatusDtoValidator : AbstractValidator<UpdatePropertyStatusDto>
{
    public UpdatePropertyStatusDtoValidator()
    {
        RuleFor(x => x.Status)
            .NotEmpty().WithMessage("Property status is required.")
            .MaximumLength(30);
    }
}

public sealed class UpdatePropertyAmenitiesDtoValidator : AbstractValidator<UpdatePropertyAmenitiesDto>
{
    public UpdatePropertyAmenitiesDtoValidator()
    {
        RuleFor(x => x.AmenityIds)
            .NotNull().WithMessage("Amenity IDs list is required.")
            .Must(ids => ids.All(id => id > 0))
            .WithMessage("All amenity IDs must be positive integers.");
    }
}

public sealed class ForceDelistPropertyDtoValidator : AbstractValidator<ForceDelistPropertyDto>
{
    public ForceDelistPropertyDtoValidator()
    {
        RuleFor(x => x.Reason)
            .MaximumLength(300).WithMessage("Reason cannot exceed 300 characters.")
            .When(x => !string.IsNullOrWhiteSpace(x.Reason));
    }
}
