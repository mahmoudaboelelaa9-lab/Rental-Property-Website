using FluentValidation;
using Rental_Property_website.DTOs.Users;
using Rental_Property_website.Services;

namespace Rental_Property_website.Validators;

public sealed class ChangePasswordDtoValidator : AbstractValidator<ChangePasswordDto>
{
    public ChangePasswordDtoValidator()
    {
        RuleFor(x => x.CurrentPassword)
            .NotEmpty().WithMessage("Current password is required.");

        RuleFor(x => x.NewPassword)
            .NotEmpty().WithMessage("New password is required.")
            .MinimumLength(6).WithMessage("New password must be at least 6 characters.")
            .MaximumLength(100)
            .NotEqual(x => x.CurrentPassword).WithMessage("New password must be different from your current password.");
    }
}

public sealed class CreateAdminDtoValidator : AbstractValidator<CreateAdminDto>
{
    public CreateAdminDtoValidator()
    {
        RuleFor(x => x.FName)
            .NotEmpty().WithMessage("First name is required.")
            .Must(v => !string.IsNullOrWhiteSpace(v)).WithMessage("First name cannot be blank.")
            .MaximumLength(50);

        RuleFor(x => x.LName)
            .NotEmpty().WithMessage("Last name is required.")
            .Must(v => !string.IsNullOrWhiteSpace(v)).WithMessage("Last name cannot be blank.")
            .MaximumLength(50);

        RuleFor(x => x.UserName)
            .NotEmpty().WithMessage("Username is required.")
            .Must(v => !string.IsNullOrWhiteSpace(v) && v.Trim().Length >= 3)
            .WithMessage("Username must be at least 3 characters.")
            .MaximumLength(50);

        RuleFor(x => x.Email)
            .NotEmpty().WithMessage("Email is required.")
            .EmailAddress().WithMessage("A valid email address is required.")
            .MaximumLength(100);

        RuleFor(x => x.Password)
            .NotEmpty().WithMessage("Password is required.")
            .MinimumLength(6).WithMessage("Password must be at least 6 characters.")
            .MaximumLength(100);

        RuleFor(x => x.Phone)
            .MaximumLength(20)
            .When(x => !string.IsNullOrWhiteSpace(x.Phone));

        RuleFor(x => x.Role)
            .Must(r => string.IsNullOrWhiteSpace(r)
                || r.Trim().Equals("Admin", StringComparison.OrdinalIgnoreCase)
                || r.Trim().Equals("Landlord", StringComparison.OrdinalIgnoreCase))
            .WithMessage("Admins can only create Admin or Landlord accounts.");

        RuleFor(x => x.DateOfBirth)
            .Must(dob => !dob.HasValue || (dob.Value >= new DateOnly(1900, 1, 1) && dob.Value <= AppClock.LocalToday))
            .WithMessage("Date of birth must be between 1900-01-01 and today.");
    }
}

public sealed class UpdateUserStatusDtoValidator : AbstractValidator<UpdateUserStatusDto>
{
    private static readonly HashSet<string> AllowedStatuses = new(StringComparer.OrdinalIgnoreCase)
    {
        "Active", "Suspended", "Deactivated"
    };

    public UpdateUserStatusDtoValidator()
    {
        RuleFor(x => x.Status)
            .NotEmpty().WithMessage("Account status is required.")
            .Must(s => !string.IsNullOrWhiteSpace(s) && AllowedStatuses.Contains(s.Trim()))
            .WithMessage("Account status must be 'Active', 'Suspended', or 'Deactivated'.");
    }
}
