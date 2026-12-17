using FluentValidation;
using Rental_Property_website.DTOs.Leases;
using Rental_Property_website.Services;

namespace Rental_Property_website.Validators;

public sealed class AddOccupantDtoValidator : AbstractValidator<AddOccupantDto>
{
    private static readonly HashSet<string> ValidRelationships = new(StringComparer.OrdinalIgnoreCase)
    {
        "Spouse", "Child", "Son", "Daughter", "Sibling", "Parent"
    };

    public AddOccupantDtoValidator()
    {
        RuleFor(x => x.Fname)
            .NotEmpty().WithMessage("First name is required.")
            .MaximumLength(50).WithMessage("First name cannot exceed 50 characters.");

        RuleFor(x => x.Lname)
            .NotEmpty().WithMessage("Last name is required.")
            .MaximumLength(50).WithMessage("Last name cannot exceed 50 characters.");

        RuleFor(x => x.Relationship)
            .Must(r => string.IsNullOrWhiteSpace(r) || ValidRelationships.Contains(r.Trim()))
            .WithMessage("Invalid relationship. Allowed values: Spouse, Child, Son, Daughter, Sibling, Parent.");

        RuleFor(x => x.DateOfBirth)
            .Must(dob => !dob.HasValue || dob.Value <= AppClock.LocalToday)
            .WithMessage("Date of birth cannot be in the future.");
    }
}

public sealed class UpdateLeaseDtoValidator : AbstractValidator<UpdateLeaseDto>
{
    public UpdateLeaseDtoValidator()
    {
        RuleFor(x => x.EndDate)
            .NotNull().WithMessage("End date is required.");

        RuleFor(x => x)
            .Must(x => !x.StartDate.HasValue || !x.EndDate.HasValue || x.EndDate.Value > x.StartDate.Value)
            .WithMessage("End date must be after start date.");

        RuleFor(x => x.SecurityDeposit)
            .InclusiveBetween(0m, 1_000_000m)
            .WithMessage("Security deposit must be between 0 and 1,000,000 EGP.");

        RuleFor(x => x.TermsAndConditions)
            .MaximumLength(1000)
            .When(x => !string.IsNullOrWhiteSpace(x.TermsAndConditions));
    }
}
