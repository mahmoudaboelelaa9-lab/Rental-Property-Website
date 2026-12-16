using Microsoft.EntityFrameworkCore;
using Rental_Property_website.Data;
using Rental_Property_website.DTOs.Users;
using Rental_Property_website.Exceptions;
using Rental_Property_website.Models;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Services.Implementations;

public class UserService : IUserService
{
    private readonly AppDbContext _context;
    private readonly ITokenService _tokenService;

    public UserService(AppDbContext context, ITokenService tokenService)
    {
        _context = context;
        _tokenService = tokenService;
    }

    private static int? CalculateAge(DateOnly? dob)
    {
        if (!dob.HasValue) return null;
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var age = today.Year - dob.Value.Year;
        if (dob.Value > today.AddYears(-age)) age--;
        return age;
    }

    public async Task<UserProfileDto> GetProfileAsync(int userId)
    {
        var user = await _context.Users
            .AsNoTracking()
            .Include(u => u.Admin)
            .Include(u => u.Landlord)
            .Include(u => u.Tenant)
            .FirstOrDefaultAsync(u => u.UserId == userId);

        if (user == null)
            throw new NotFoundException("User not found.");

        var role = user.Admin != null ? "Admin"
                 : user.Landlord != null ? "Landlord"
                 : user.Tenant != null ? "Tenant"
                 : "Unknown";

        var reviewCount = 0;
        var avgRating = 0m;
        var recentReviews = new List<UserReviewItemDto>();

        if (role == "Landlord")
        {
            var rating = await _context.VwLandlordRatings
                .AsNoTracking()
                .FirstOrDefaultAsync(r => r.LandlordId == userId);
            if (rating != null)
            {
                reviewCount = rating.ReviewCount ?? 0;
                avgRating = rating.AvgRating ?? 0m;
            }

            recentReviews = await _context.LandlordReviews
                .AsNoTracking()
                .Where(r => r.LandlordId == userId)
                .OrderByDescending(r => r.CreatedAt)
                .Take(10)
                .Select(r => new UserReviewItemDto
                {
                    ReviewerId = r.TenantId,
                    ReviewerName = r.Tenant.User.Fname + " " + r.Tenant.User.Lname,
                    Rate = r.Rate,
                    Comment = r.Comment,
                    CreatedAt = r.CreatedAt
                })
                .ToListAsync();
        }
        else if (role == "Tenant")
        {
            var rating = await _context.VwTenantRatings
                .AsNoTracking()
                .FirstOrDefaultAsync(r => r.TenantId == userId);
            if (rating != null)
            {
                reviewCount = rating.ReviewCount ?? 0;
                avgRating = rating.AvgRating ?? 0m;
            }

            recentReviews = await _context.TenantReviews
                .AsNoTracking()
                .Where(r => r.TenantId == userId)
                .OrderByDescending(r => r.CreatedAt)
                .Take(10)
                .Select(r => new UserReviewItemDto
                {
                    ReviewerId = r.LandlordId,
                    ReviewerName = r.Landlord.User.Fname + " " + r.Landlord.User.Lname,
                    Rate = r.Rate,
                    Comment = r.Comment,
                    CreatedAt = r.CreatedAt
                })
                .ToListAsync();
        }

        return new UserProfileDto
        {
            UserId = user.UserId,
            FName = user.Fname,
            LName = user.Lname,
            FullName = $"{user.Fname} {user.Lname}",
            UserName = user.UserName,
            Email = user.Email,
            Phone = user.Phone,
            DateOfBirth = user.DateOfBirth,
            Age = CalculateAge(user.DateOfBirth),
            Role = role,
            AccountStatus = user.AccountStatus,
            IsBanned = user.IsBanned,
            BanEndAt = user.BanEndAt,
            IsPermanentBan = user.IsPermanentBan,
            ReviewCount = reviewCount,
            AvgRating = avgRating,
            RecentReviews = recentReviews
        };
    }

    public async Task<UserProfileDto> UpdateMyProfileAsync(int userId, UpdateProfileDto dto)
    {
        var user = await _context.Users.FindAsync(userId);
        if (user == null)
            throw new NotFoundException("User not found.");

        if (dto.DateOfBirth.HasValue)
        {
            var today = DateOnly.FromDateTime(DateTime.UtcNow);
            if (dto.DateOfBirth.Value < new DateOnly(1900, 1, 1) || dto.DateOfBirth.Value > today)
                throw new BadRequestException("Date of birth must be between 1900-01-01 and today.");
        }

        var normalizedUserName = dto.UserName.Trim();
        var usernameTaken = await _context.Users
            .AnyAsync(u => u.UserId != userId && u.UserName.ToLower() == normalizedUserName.ToLower());
        if (usernameTaken)
            throw new ConflictException("Username is already taken.");

        user.Fname = dto.FName.Trim();
        user.Lname = dto.LName.Trim();
        user.UserName = normalizedUserName;
        user.Phone = string.IsNullOrWhiteSpace(dto.Phone) ? null : dto.Phone.Trim();
        user.DateOfBirth = dto.DateOfBirth;

        await _context.SaveChangesAsync();
        return await GetProfileAsync(userId);
    }

    public async Task ChangePasswordAsync(int userId, ChangePasswordDto dto)
    {
        var user = await _context.Users.FindAsync(userId);
        if (user == null)
            throw new NotFoundException("User not found.");

        if (!_tokenService.VerifyPassword(user, dto.CurrentPassword))
            throw new BadRequestException("Current password is incorrect.");

        user.Password = _tokenService.HashPassword(user, dto.NewPassword);
        await _context.SaveChangesAsync();
    }

    public async Task<List<UserListItemDto>> GetAllUsersAsync(string? role, string? search)
    {
        var query = _context.Users
            .AsNoTracking()
            .Include(u => u.Admin)
            .Include(u => u.Landlord)
            .Include(u => u.Tenant)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(role))
        {
            var r = role.Trim().ToLower();
            query = r switch
            {
                "admin" => query.Where(u => u.Admin != null),
                "landlord" => query.Where(u => u.Landlord != null),
                "tenant" => query.Where(u => u.Tenant != null),
                _ => query
            };
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var s = search.Trim().ToLower();
            query = query.Where(u =>
                u.Fname.ToLower().Contains(s) ||
                u.Lname.ToLower().Contains(s) ||
                u.Email.ToLower().Contains(s) ||
                u.UserName.ToLower().Contains(s));
        }

        var users = await query.OrderBy(u => u.UserId).ToListAsync();

        var landlordRatings = await _context.VwLandlordRatings
            .AsNoTracking()
            .ToDictionaryAsync(x => x.LandlordId, x => (Avg: (decimal?)x.AvgRating, Count: (int?)x.ReviewCount));
        var tenantRatings = await _context.VwTenantRatings
            .AsNoTracking()
            .ToDictionaryAsync(x => x.TenantId, x => (Avg: (decimal?)x.AvgRating, Count: (int?)x.ReviewCount));

        var tenantPenaltyCounts = await _context.Penalties
            .AsNoTracking()
            .Where(p => p.TenantId != null && p.Type != "Ban")
            .GroupBy(p => p.TenantId!.Value)
            .Select(g => new { UserId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.UserId, x => x.Count);

        var landlordPenaltyCounts = await _context.Penalties
            .AsNoTracking()
            .Where(p => p.LandlordId != null && p.Type != "Ban")
            .GroupBy(p => p.LandlordId!.Value)
            .Select(g => new { UserId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.UserId, x => x.Count);

        return users.Select(u =>
        {
            var userRole = u.Admin != null ? "Admin"
                         : u.Landlord != null ? "Landlord"
                         : u.Tenant != null ? "Tenant"
                         : "Unknown";

            decimal? avg = null;
            int? cnt = null;
            var penaltyCount = 0;

            if (userRole == "Landlord")
            {
                if (landlordRatings.TryGetValue(u.UserId, out var lr))
                {
                    avg = lr.Avg;
                    cnt = lr.Count;
                }
                landlordPenaltyCounts.TryGetValue(u.UserId, out penaltyCount);
            }
            else if (userRole == "Tenant")
            {
                if (tenantRatings.TryGetValue(u.UserId, out var tr))
                {
                    avg = tr.Avg;
                    cnt = tr.Count;
                }
                tenantPenaltyCounts.TryGetValue(u.UserId, out penaltyCount);
            }

            return new UserListItemDto
            {
                UserId = u.UserId,
                FullName = $"{u.Fname} {u.Lname}",
                UserName = u.UserName,
                Email = u.Email,
                Phone = u.Phone,
                Role = userRole,
                AccountStatus = u.AccountStatus,
                IsBanned = u.IsBanned,
                BanEndAt = u.BanEndAt,
                IsPermanentBan = u.IsPermanentBan,
                NonBanPenaltyCount = penaltyCount,
                AvgRating = avg,
                ReviewCount = cnt
            };
        }).ToList();
    }

    public async Task<UserListItemDto> CreateAdminAsync(CreateAdminDto dto)
    {
        var normalizedEmail = dto.Email.Trim().ToLower();
        var normalizedUserName = dto.UserName.Trim();

        if (await _context.Users.AnyAsync(u => u.Email.ToLower() == normalizedEmail))
            throw new ConflictException("Email already exists.");

        if (await _context.Users.AnyAsync(u => u.UserName.ToLower() == normalizedUserName.ToLower()))
            throw new ConflictException("Username already exists.");

        await using var transaction = await _context.Database.BeginTransactionAsync();
        try
        {
            var user = new User
            {
                Fname = dto.FName.Trim(),
                Lname = dto.LName.Trim(),
                UserName = normalizedUserName,
                Email = normalizedEmail,
                Phone = string.IsNullOrWhiteSpace(dto.Phone) ? null : dto.Phone.Trim(),
                DateOfBirth = dto.DateOfBirth,
                AccountStatus = "Active",
                IsBanned = false,
                IsPermanentBan = false,
                BanEndAt = null
            };
            user.Password = _tokenService.HashPassword(user, dto.Password);

            _context.Users.Add(user);
            await _context.SaveChangesAsync();

            _context.Admins.Add(new Admin { UserId = user.UserId });
            await _context.SaveChangesAsync();
            await transaction.CommitAsync();

            return new UserListItemDto
            {
                UserId = user.UserId,
                FullName = $"{user.Fname} {user.Lname}",
                UserName = user.UserName,
                Email = user.Email,
                Phone = user.Phone,
                Role = "Admin",
                AccountStatus = user.AccountStatus,
                IsBanned = false,
                IsPermanentBan = false,
                NonBanPenaltyCount = 0
            };
        }
        catch
        {
            await transaction.RollbackAsync();
            throw;
        }
    }
}
