using System.ComponentModel.DataAnnotations;

namespace Rental_Property_website.DTOs.Auth;

public class RegisterDto
{
    [Required, MaxLength(50)]
    public string FName { get; set; } = string.Empty;

    [Required, MaxLength(50)]
    public string LName { get; set; } = string.Empty;

    [Required, MinLength(3), MaxLength(50)]
    public string UserName { get; set; } = string.Empty;

    [Required, EmailAddress, MaxLength(100)]
    [RegularExpression(@"^[a-zA-Z0-9._%+-]+@gmail\.com$", ErrorMessage = "Only @gmail.com email addresses are allowed.")]
    public string Email { get; set; } = string.Empty;

    [Required, MinLength(6), MaxLength(100)]
    public string Password { get; set; } = string.Empty;

    [MaxLength(20)]
    public string? Phone { get; set; }

    public DateOnly? DateOfBirth { get; set; }

    [Required]
    public string Role { get; set; } = "Tenant";
}

public class VerifyOtpDto
{
    [Required, EmailAddress]
    [RegularExpression(@"^[a-zA-Z0-9._%+-]+@gmail\.com$", ErrorMessage = "Only @gmail.com email addresses are allowed.")]
    public string Email { get; set; } = string.Empty;

    [Required, RegularExpression(@"^\d{6}$", ErrorMessage = "OTP code must be 6 digits.")]
    public string OtpCode { get; set; } = string.Empty;
}

public class ResendOtpDto
{
    [Required, EmailAddress]
    [RegularExpression(@"^[a-zA-Z0-9._%+-]+@gmail\.com$", ErrorMessage = "Only @gmail.com email addresses are allowed.")]
    public string Email { get; set; } = string.Empty;
}

public class LoginDto
{
    [Required]
    public string Identifier { get; set; } = string.Empty;

    [Required]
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
    public string AccountStatus { get; set; } = "Active";
}
