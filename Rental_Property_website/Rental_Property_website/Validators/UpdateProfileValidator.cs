using FluentValidation;
using Rental_Property_website.DTOs.Users;

namespace Rental_Property_website.Validators;

public sealed class UpdateProfileValidator : AbstractValidator<UpdateProfileDto>
{
    public UpdateProfileValidator()
    {
        RuleFor(x => x.FName)
            .NotEmpty().WithMessage("First name is required.")
            .Must(v => !string.IsNullOrWhiteSpace(v)).WithMessage("First name cannot be blank.")
            .MaximumLength(50);

        RuleFor(x => x.LName)
            .NotEmpty().WithMessage("Last name is required.")
            .Must(v => !string.IsNullOrWhiteSpace(v)).WithMessage("Last name cannot be blank.")
            .MaximumLength(50);

        RuleFor(x => x.Phone)
            .MaximumLength(20)
            .When(x => !string.IsNullOrWhiteSpace(x.Phone));
    }
}
