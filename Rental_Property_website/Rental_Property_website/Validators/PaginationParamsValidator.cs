using FluentValidation;
using Rental_Property_website.DTOs.Common;

namespace Rental_Property_website.Validators;

public sealed class PaginationParamsValidator : AbstractValidator<PaginationParams>
{
    public PaginationParamsValidator()
    {
        RuleFor(x => x.PageNumber)
            .GreaterThanOrEqualTo(1)
            .WithMessage("Page number must be at least 1.");

        RuleFor(x => x.PageSize)
            .InclusiveBetween(1, PaginationParams.MaxPageSize)
            .WithMessage($"Page size must be between 1 and {PaginationParams.MaxPageSize}.");
    }
}
