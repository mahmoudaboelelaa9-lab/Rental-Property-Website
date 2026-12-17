using System.ComponentModel.DataAnnotations;

namespace Rental_Property_website.DTOs.Users;

public class UpdateProfileDto
{
    [Required, MaxLength(50)]
    public string FName { get; set; } = string.Empty;

    [Required, MaxLength(50)]
    public string LName { get; set; } = string.Empty;

    [Required, MinLength(3), MaxLength(50)]
    public string UserName { get; set; } = string.Empty;

    [MaxLength(20)]
    public string? Phone { get; set; }

    public DateOnly? DateOfBirth { get; set; }
}

public class ChangePasswordDto
{
    [Required]
    public string CurrentPassword { get; set; } = string.Empty;

    [Required, MinLength(6), MaxLength(100)]
    public string NewPassword { get; set; } = string.Empty;
}

public class CreateAdminDto
{
    [Required, MaxLength(50)]
    public string FName { get; set; } = string.Empty;

    [Required, MaxLength(50)]
    public string LName { get; set; } = string.Empty;

    [Required, MinLength(3), MaxLength(50)]
    public string UserName { get; set; } = string.Empty;

    [Required, EmailAddress, MaxLength(100)]
    public string Email { get; set; } = string.Empty;

    [Required, MinLength(6), MaxLength(100)]
    public string Password { get; set; } = string.Empty;

    [MaxLength(20)]
    public string? Phone { get; set; }

    public DateOnly? DateOfBirth { get; set; }

    [MaxLength(20)]
    public string Role { get; set; } = "Admin";
}

public class UpdateUserStatusDto
{
    [Required, MaxLength(20)]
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
