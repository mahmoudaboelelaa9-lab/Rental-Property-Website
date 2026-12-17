using System.Text.RegularExpressions;
using FluentValidation;
using Rental_Property_website.DTOs.Auth;
using Rental_Property_website.Services;

namespace Rental_Property_website.Validators;

public sealed class RegisterDtoValidator : AbstractValidator<RegisterDto>
{
    private static readonly Regex GmailRegex =
        new(@"^[a-zA-Z0-9._%+-]+@gmail\.com$", RegexOptions.IgnoreCase | RegexOptions.Compiled);

    public RegisterDtoValidator()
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
            .MaximumLength(100)
            .Must(e => !string.IsNullOrWhiteSpace(e) && GmailRegex.IsMatch(e.Trim()))
            .WithMessage("Only valid @gmail.com email addresses are allowed.");

        RuleFor(x => x.Password)
            .NotEmpty().WithMessage("Password is required.")
            .MinimumLength(6).WithMessage("Password must be at least 6 characters.")
            .MaximumLength(100);

        RuleFor(x => x.Phone)
            .MaximumLength(20)
            .When(x => !string.IsNullOrWhiteSpace(x.Phone));

        RuleFor(x => x.Role)
            .NotEmpty().WithMessage("Role is required.")
            .Must(r =>
            {
                var trimmed = r?.Trim();
                return trimmed == "Tenant" || trimmed == "Landlord";
            })
            .WithMessage("Role must be 'Tenant' or 'Landlord'.");

        RuleFor(x => x.DateOfBirth)
            .Must(dob => !dob.HasValue || (dob.Value >= new DateOnly(1900, 1, 1) && dob.Value <= AppClock.LocalToday))
            .WithMessage("Date of birth must be between 1900-01-01 and today.");
    }
}

public sealed class VerifyOtpDtoValidator : AbstractValidator<VerifyOtpDto>
{
    private static readonly Regex GmailRegex =
        new(@"^[a-zA-Z0-9._%+-]+@gmail\.com$", RegexOptions.IgnoreCase | RegexOptions.Compiled);

    private static readonly Regex SixDigitsRegex =
        new(@"^\d{6}$", RegexOptions.Compiled);

    public VerifyOtpDtoValidator()
    {
        RuleFor(x => x.Email)
            .NotEmpty().WithMessage("Email is required.")
            .Must(e => !string.IsNullOrWhiteSpace(e) && GmailRegex.IsMatch(e.Trim()))
            .WithMessage("Only valid @gmail.com email addresses are allowed.");

        RuleFor(x => x.OtpCode)
            .NotEmpty().WithMessage("Verification code is required.")
            .Must(c => !string.IsNullOrWhiteSpace(c) && SixDigitsRegex.IsMatch(c.Trim()))
            .WithMessage("OTP code must be 6 digits.");
    }
}

public sealed class ResendOtpDtoValidator : AbstractValidator<ResendOtpDto>
{
    private static readonly Regex GmailRegex =
        new(@"^[a-zA-Z0-9._%+-]+@gmail\.com$", RegexOptions.IgnoreCase | RegexOptions.Compiled);

    public ResendOtpDtoValidator()
    {
        RuleFor(x => x.Email)
            .NotEmpty().WithMessage("Email is required.")
            .Must(e => !string.IsNullOrWhiteSpace(e) && GmailRegex.IsMatch(e.Trim()))
            .WithMessage("Only valid @gmail.com email addresses are allowed.");
    }
}

public sealed class LoginDtoValidator : AbstractValidator<LoginDto>
{
    public LoginDtoValidator()
    {
        RuleFor(x => x.Identifier)
            .NotEmpty().WithMessage("Username or email is required.")
            .Must(v => !string.IsNullOrWhiteSpace(v)).WithMessage("Username or email cannot be blank.")
            .MaximumLength(100);

        RuleFor(x => x.Password)
            .NotEmpty().WithMessage("Password is required.")
            .MaximumLength(100);
    }
}
