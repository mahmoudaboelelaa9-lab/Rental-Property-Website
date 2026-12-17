using FluentValidation;
using Rental_Property_website.DTOs.Reviews;

namespace Rental_Property_website.Validators;

public sealed class UpsertPropertyReviewValidator : AbstractValidator<UpsertPropertyReviewDto>
{
    public UpsertPropertyReviewValidator()
    {
        RuleFor(x => x.PropertyId)
            .GreaterThan(0).WithMessage("A valid property must be selected.");

        RuleFor(x => x.Rate)
            .InclusiveBetween(1, 5).WithMessage("Rating must be a whole number between 1 and 5.");

        RuleFor(x => x.Comment)
            .MaximumLength(500).WithMessage("Comment cannot exceed 500 characters.")
            .When(x => !string.IsNullOrWhiteSpace(x.Comment));
    }
}

public sealed class UpsertLandlordReviewValidator : AbstractValidator<UpsertLandlordReviewDto>
{
    public UpsertLandlordReviewValidator()
    {
        RuleFor(x => x.LandlordId)
            .GreaterThan(0).WithMessage("A valid landlord must be selected.");

        RuleFor(x => x.Rate)
            .InclusiveBetween(1, 5).WithMessage("Rating must be a whole number between 1 and 5.");

        RuleFor(x => x.Comment)
            .MaximumLength(500).WithMessage("Comment cannot exceed 500 characters.")
            .When(x => !string.IsNullOrWhiteSpace(x.Comment));
    }
}

public sealed class UpsertTenantReviewValidator : AbstractValidator<UpsertTenantReviewDto>
{
    public UpsertTenantReviewValidator()
    {
        RuleFor(x => x.TenantId)
            .GreaterThan(0).WithMessage("A valid tenant must be selected.");

        RuleFor(x => x.Rate)
            .InclusiveBetween(1, 5).WithMessage("Rating must be a whole number between 1 and 5.");

        RuleFor(x => x.Comment)
            .MaximumLength(500).WithMessage("Comment cannot exceed 500 characters.")
            .When(x => !string.IsNullOrWhiteSpace(x.Comment));
    }
}
