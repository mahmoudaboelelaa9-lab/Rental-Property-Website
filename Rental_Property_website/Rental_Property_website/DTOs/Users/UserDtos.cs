using System.ComponentModel.DataAnnotations;
using Rental_Property_website.Validation;

namespace Rental_Property_website.DTOs.Users;

public class UpdateProfileDto
{
    [Required(ErrorMessage = "First name is required."), MaxLength(50)]
    public string FName { get; set; } = string.Empty;

    [Required(ErrorMessage = "Last name is required."), MaxLength(50)]
    public string LName { get; set; } = string.Empty;

    [MaxLength(20)]
    public string? Phone { get; set; }

    public DateOnly? DateOfBirth { get; set; }
}

public class ChangePasswordDto
{
    [Required(ErrorMessage = "Current password is required.")]
    public string CurrentPassword { get; set; } = string.Empty;

    [Required(ErrorMessage = "New password is required."), MinLength(6, ErrorMessage = "New password must be at least 6 characters."), MaxLength(100)]
    [NotEqualToProperty(nameof(CurrentPassword), ErrorMessage = "New password must be different from your current password.")]
    public string NewPassword { get; set; } = string.Empty;
}

public class CreateAdminDto
{
    [Required(ErrorMessage = "First name is required."), MaxLength(50)]
    public string FName { get; set; } = string.Empty;

    [Required(ErrorMessage = "Last name is required."), MaxLength(50)]
    public string LName { get; set; } = string.Empty;

    [Required(ErrorMessage = "Username is required."), TrimmedMinLength(3, ErrorMessage = "Username must be at least 3 characters."), MaxLength(50)]
    public string UserName { get; set; } = string.Empty;

    [Required(ErrorMessage = "Email is required."), EmailAddress(ErrorMessage = "A valid email address is required."), MaxLength(100)]
    public string Email { get; set; } = string.Empty;

    [Required(ErrorMessage = "Password is required."), MinLength(6, ErrorMessage = "Password must be at least 6 characters."), MaxLength(100)]
    public string Password { get; set; } = string.Empty;

    [MaxLength(20)]
    public string? Phone { get; set; }

    [LocalDateOnlyBounds(MinDate = "1900-01-01", MaxIsToday = true, ErrorMessage = "Date of birth must be between 1900-01-01 and today.")]
    public DateOnly? DateOfBirth { get; set; }

    [MaxLength(20)]
    [AllowedStringValues("Admin", "Landlord", ErrorMessage = "Admins can only create Admin or Landlord accounts.")]
    public string Role { get; set; } = "Admin";
}

public class UpdateUserStatusDto
{
    [Required(ErrorMessage = "Account status is required."), MaxLength(20)]
    [AllowedStringValues("Active", "Suspended", "Deactivated", ErrorMessage = "Account status must be 'Active', 'Suspended', or 'Deactivated'.")]
    public string Status { get; set; } = string.Empty;
}

public class UserReviewItemDto
{
    public int ReviewerId { get; set; }
    public string ReviewerName { get; set; } = string.Empty;
    public int Rate { get; set; }
    public string? Comment { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class UserProfileDto
{
    public int UserId { get; set; }
    public string FName { get; set; } = string.Empty;
    public string LName { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public string UserName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string? Phone { get; set; }
    public DateOnly? DateOfBirth { get; set; }
    public int? Age { get; set; }
    public string Role { get; set; } = string.Empty;
    public string AccountStatus { get; set; } = "Active";
    public bool IsBanned { get; set; }
    public DateTime? BanEndAt { get; set; }
    public bool IsPermanentBan { get; set; }
    public int ReviewCount { get; set; }
    public decimal AvgRating { get; set; }
    public List<UserReviewItemDto> RecentReviews { get; set; } = new();
}

public class UserListItemDto
{
    public int UserId { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string UserName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string? Phone { get; set; }
    public string Role { get; set; } = string.Empty;
    public string AccountStatus { get; set; } = "Active";
    public bool IsBanned { get; set; }
    public DateTime? BanEndAt { get; set; }
    public bool IsPermanentBan { get; set; }
    public int PriorPenaltyCount { get; set; }
    public int NonBanPenaltyCount => PriorPenaltyCount;
    public decimal? AvgRating { get; set; }
    public int? ReviewCount { get; set; }
}
