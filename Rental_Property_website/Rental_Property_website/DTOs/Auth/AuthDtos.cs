using System.ComponentModel.DataAnnotations;
using Rental_Property_website.Validation;

namespace Rental_Property_website.DTOs.Auth;

public class RegisterDto
{
    [Required(ErrorMessage = "First name is required."), MaxLength(50)]
    public string FName { get; set; } = string.Empty;

    [Required(ErrorMessage = "Last name is required."), MaxLength(50)]
    public string LName { get; set; } = string.Empty;

    [Required(ErrorMessage = "Username is required."), TrimmedMinLength(3, ErrorMessage = "Username must be at least 3 characters."), MaxLength(50)]
    public string UserName { get; set; } = string.Empty;

    [Required(ErrorMessage = "Email is required."), MaxLength(100)]
    [GmailAddress(ErrorMessage = "Only valid @gmail.com email addresses are allowed.")]
    public string Email { get; set; } = string.Empty;

    [Required(ErrorMessage = "Password is required."), MinLength(6, ErrorMessage = "Password must be at least 6 characters."), MaxLength(100)]
    public string Password { get; set; } = string.Empty;

    [MaxLength(20)]
    public string? Phone { get; set; }

    [LocalDateOnlyBounds(MinDate = "1900-01-01", MaxIsToday = true, ErrorMessage = "Date of birth must be between 1900-01-01 and today.")]
    public DateOnly? DateOfBirth { get; set; }

    [Required(ErrorMessage = "Role is required.")]
    [AllowedStringValues(false, "Tenant", "Landlord", ErrorMessage = "Role must be 'Tenant' or 'Landlord'.")]
    public string Role { get; set; } = "Tenant";
}

public class VerifyOtpDto
{
    [Required(ErrorMessage = "Email is required.")]
    [GmailAddress(ErrorMessage = "Only valid @gmail.com email addresses are allowed.")]
    public string Email { get; set; } = string.Empty;

    [Required(ErrorMessage = "Verification code is required."), TrimmedRegularExpression(@"^\d{6}$", ErrorMessage = "OTP code must be 6 digits.")]
    public string OtpCode { get; set; } = string.Empty;
}

public class ResendOtpDto
{
    [Required(ErrorMessage = "Email is required.")]
    [GmailAddress(ErrorMessage = "Only valid @gmail.com email addresses are allowed.")]
    public string Email { get; set; } = string.Empty;
}

public class LoginDto
{
    [Required(ErrorMessage = "Username or email is required."), MaxLength(100)]
    public string Identifier { get; set; } = string.Empty;

    [Required(ErrorMessage = "Password is required."), MaxLength(100)]
    public string Password { get; set; } = string.Empty;
}

public class RegisterPendingResponseDto
{
    public string Message { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public int ExpiresInMinutes { get; set; }
}

public class AuthResponseDto
{
    public string Token { get; set; } = string.Empty;
    public int UserId { get; set; }
    public string FName { get; set; } = string.Empty;
    public string LName { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public string UserName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string? Phone { get; set; }
    public DateOnly? DateOfBirth { get; set; }
    public string Role { get; set; } = string.Empty;
    public bool IsBanned { get; set; }
    public bool IsPermanentBan { get; set; }
    public DateTime? BanEndAt { get; set; }
}
