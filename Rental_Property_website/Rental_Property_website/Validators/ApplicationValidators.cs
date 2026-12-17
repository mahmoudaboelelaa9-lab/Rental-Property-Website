using FluentValidation;
using Rental_Property_website.DTOs.Applications;
using Rental_Property_website.Services;

namespace Rental_Property_website.Validators;

public sealed class CreateApplicationDtoValidator : AbstractValidator<CreateApplicationDto>
{
    public CreateApplicationDtoValidator()
    {
        RuleFor(x => x.PropertyId)
            .GreaterThan(0).WithMessage("Invalid property ID.");

        RuleFor(x => x.MoveInDate)
            .Must(d => !d.HasValue || d.Value >= AppClock.LocalToday)
            .WithMessage("Move-in date cannot be in the past.");

        RuleFor(x => x.MonthlyRent)
            .InclusiveBetween(1m, 1_000_000m)
            .When(x => x.MonthlyRent.HasValue)
            .WithMessage("Monthly rent must be between 1 and 1,000,000 EGP.");

        RuleFor(x => x.Notes)
            .MaximumLength(500)
            .When(x => !string.IsNullOrWhiteSpace(x.Notes));
    }
}

public sealed class DecideApplicationDtoValidator : AbstractValidator<DecideApplicationDto>
{
    public DecideApplicationDtoValidator()
    {
        RuleFor(x => x.EndDate)
            .NotNull()
            .When(x => x.IsApproved)
            .WithMessage("End date is required when approving a rental application.");

        RuleFor(x => x)
            .Must(x => !x.IsApproved || !x.StartDate.HasValue || !x.EndDate.HasValue || x.EndDate.Value > x.StartDate.Value)
            .WithMessage("End date must be after start date.");

        RuleFor(x => x.SecurityDeposit)
            .InclusiveBetween(0m, 1_000_000m)
            .When(x => x.SecurityDeposit.HasValue)
            .WithMessage("Security deposit must be between 0 and 1,000,000 EGP.");

        RuleFor(x => x.Notes)
            .MaximumLength(500)
            .When(x => !string.IsNullOrWhiteSpace(x.Notes));

        RuleFor(x => x.TermsAndConditions)
            .MaximumLength(1000)
            .When(x => !string.IsNullOrWhiteSpace(x.TermsAndConditions));
    }
}
