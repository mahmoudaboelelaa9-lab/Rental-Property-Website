using Microsoft.EntityFrameworkCore;
using Rental_Property_website.Data;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Users;
using Rental_Property_website.Exceptions;
using Rental_Property_website.Models;
using Rental_Property_website.Security;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Services.Implementations;

public class UserService : IUserService
{
    private readonly AppDbContext _context;
    private readonly ITokenService _tokenService;
    private readonly IUserAuthCache _userAuthCache;
    private readonly ILogger<UserService> _logger;

    private static readonly Dictionary<string, string> AllowedAdminStatuses = new(StringComparer.OrdinalIgnoreCase)
    {
        ["Active"] = "Active",
        ["Suspended"] = "Suspended",
        ["Deactivated"] = "Deactivated"
    };

    private static readonly Dictionary<string, string> FilterAccountStatuses = new(StringComparer.OrdinalIgnoreCase)
    {
        ["Active"] = "Active",
        ["Banned"] = "Banned",
        ["Suspended"] = "Suspended",
        ["Deactivated"] = "Deactivated"
    };

    public UserService(
        AppDbContext context,
        ITokenService tokenService,
        IUserAuthCache userAuthCache,
        ILogger<UserService> logger)
    {
        _context = context;
        _tokenService = tokenService;
        _userAuthCache = userAuthCache;
        _logger = logger;
    }

    private static int? CalculateAge(DateOnly? dob)
    {
        if (!dob.HasValue) return null;
        var today = AppClock.LocalToday;
        var age = today.Year - dob.Value.Year;
        if (dob.Value > today.AddYears(-age)) age--;
        return age;
    }

    public async Task<UserProfileDto> GetProfileAsync(
        int userId,
        int? callerUserId = null,
        string? callerRole = null,
        CancellationToken ct = default)
    {
        var user = await _context.Users
            .AsNoTracking()
            .Where(u => u.UserId == userId)
            .Select(u => new
            {
                u.UserId,
                u.Fname,
                u.Lname,
                FullName = u.Fname + " " + u.Lname,
                u.UserName,
                u.Email,
                u.Phone,
                u.DateOfBirth,
                u.AccountStatus,
                u.IsBanned,
                u.BanEndAt,
                u.IsPermanentBan,
                IsAdmin = u.Admin != null,
                IsLandlord = u.Landlord != null,
                IsTenant = u.Tenant != null
            })
            .FirstOrDefaultAsync(ct);

        if (user == null)
            throw new NotFoundException("User not found.");

        var role = user.IsAdmin ? "Admin"
                 : user.IsLandlord ? "Landlord"
                 : user.IsTenant ? "Tenant"
                 : "Unknown";

        var canViewPrivate = (callerUserId.HasValue && callerUserId.Value == userId)
            || string.Equals(callerRole, "Admin", StringComparison.OrdinalIgnoreCase);

        var reviewCount = 0;
        var avgRating = 0m;
        var recentReviews = new List<UserReviewItemDto>();

        if (role == "Landlord")
        {
            var rating = await _context.VwLandlordRatings
                .AsNoTracking()
                .FirstOrDefaultAsync(r => r.LandlordId == userId, ct);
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
                .ToListAsync(ct);
        }
        else if (role == "Tenant")
        {
            var rating = await _context.VwTenantRatings
                .AsNoTracking()
                .FirstOrDefaultAsync(r => r.TenantId == userId, ct);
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
                .ToListAsync(ct);
        }

        return new UserProfileDto
        {
            UserId = user.UserId,
            FName = user.Fname,
            LName = user.Lname,
            FullName = user.FullName,
            UserName = user.UserName,
            Email = canViewPrivate ? user.Email : string.Empty,
            Phone = canViewPrivate || role == "Landlord" ? user.Phone : null,
            DateOfBirth = canViewPrivate ? user.DateOfBirth : null,
            Age = canViewPrivate ? CalculateAge(user.DateOfBirth) : null,
            Role = role,
            AccountStatus = canViewPrivate
                ? user.AccountStatus
                : string.Equals(user.AccountStatus, "Active", StringComparison.OrdinalIgnoreCase)
                    ? "Active"
                    : "Unavailable",
            IsBanned = canViewPrivate && user.IsBanned,
            BanEndAt = canViewPrivate ? AppClock.AsUtc(user.BanEndAt) : null,
            IsPermanentBan = canViewPrivate && user.IsPermanentBan,
            ReviewCount = reviewCount,
            AvgRating = avgRating,
            RecentReviews = recentReviews
        };
    }

    public async Task<UserProfileDto> UpdateMyProfileAsync(int userId, UpdateProfileDto dto, CancellationToken ct = default)
    {
        var user = await _context.Users.FirstOrDefaultAsync(u => u.UserId == userId, ct);
        if (user == null)
            throw new NotFoundException("User not found.");

        var fName = dto.FName.Trim();
        var lName = dto.LName.Trim();
        if (string.IsNullOrEmpty(fName) || string.IsNullOrEmpty(lName))
            throw new BadRequestException("First name and last name are required.");

        if (dto.DateOfBirth.HasValue)
        {
            var today = AppClock.LocalToday;
            if (dto.DateOfBirth.Value < new DateOnly(1900, 1, 1) || dto.DateOfBirth.Value > today)
                throw new BadRequestException("Date of birth must be between 1900-01-01 and today.");
        }

        user.Fname = fName;
        user.Lname = lName;
        user.Phone = string.IsNullOrWhiteSpace(dto.Phone) ? null : dto.Phone.Trim();
        user.DateOfBirth = dto.DateOfBirth;

        await _context.SaveChangesAsync(ct);
        _logger.LogInformation("User {UserId} updated their personal profile.", userId);

        return await GetProfileAsync(userId, callerUserId: userId, callerRole: null, ct);
    }

    public async Task ChangePasswordAsync(int userId, ChangePasswordDto dto, CancellationToken ct = default)
    {
        var user = await _context.Users.FirstOrDefaultAsync(u => u.UserId == userId, ct);
        if (user == null)
            throw new NotFoundException("User not found.");

        if (!_tokenService.VerifyPassword(user, dto.CurrentPassword))
            throw new BadRequestException("Current password is incorrect.");

        user.Password = _tokenService.HashPassword(user, dto.NewPassword);
        await _context.SaveChangesAsync(ct);
        _logger.LogInformation("User {UserId} changed their password.", userId);
    }

    public async Task<PagedResult<UserListItemDto>> GetAllUsersAsync(
        string? role = null,
        string? status = null,
        bool? isBanned = null,
        string? search = null,
        int page = 1,
        int pageSize = 25,
        CancellationToken ct = default)
    {
        var safePage = Math.Max(1, page);
        var safePageSize = Math.Clamp(pageSize, 1, PaginationParams.MaxPageSize);

        var query = _context.Users.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(role))
        {
            var r = role.Trim().ToLowerInvariant();
            query = r switch
            {
                "admin" => query.Where(u => u.Admin != null),
                "landlord" => query.Where(u => u.Landlord != null),
                "tenant" => query.Where(u => u.Tenant != null),
                _ => query
            };
        }

        if (!string.IsNullOrWhiteSpace(status))
        {
            if (!FilterAccountStatuses.TryGetValue(status.Trim(), out var normalizedStatus))
                throw new BadRequestException("Invalid account status filter.");

            query = query.Where(u => u.AccountStatus == normalizedStatus);
        }

        if (isBanned.HasValue)
            query = query.Where(u => u.IsBanned == isBanned.Value);

        var searchTokens = SearchQueryHelper.Tokenize(search);
        foreach (var rawToken in searchTokens)
        {
            var token = rawToken;
            query = query.Where(u =>
                (u.Fname + " " + u.Lname).ToLower().Contains(token) ||
                u.Fname.ToLower().Contains(token) ||
                u.Lname.ToLower().Contains(token) ||
                u.UserName.ToLower().Contains(token) ||
                u.Email.ToLower().Contains(token));
        }

        var totalCount = await query.CountAsync(ct);
        var users = await query
            .OrderBy(u => u.UserId)
            .Skip((safePage - 1) * safePageSize)
            .Take(safePageSize)
            .Select(u => new
            {
                u.UserId,
                u.Fname,
                u.Lname,
                u.UserName,
                u.Email,
                u.Phone,
                u.AccountStatus,
                u.IsBanned,
                u.BanEndAt,
                u.IsPermanentBan,
                IsAdmin = u.Admin != null,
                IsLandlord = u.Landlord != null,
                IsTenant = u.Tenant != null
            })
            .ToListAsync(ct);

        var userIds = users.Select(u => u.UserId).ToList();

        var landlordRatings = userIds.Count > 0
            ? await _context.VwLandlordRatings
                .AsNoTracking()
                .Where(x => userIds.Contains(x.LandlordId))
                .ToDictionaryAsync(x => x.LandlordId, x => (Avg: (decimal?)x.AvgRating, Count: (int?)x.ReviewCount), ct)
            : new Dictionary<int, (decimal? Avg, int? Count)>();

        var tenantRatings = userIds.Count > 0
            ? await _context.VwTenantRatings
                .AsNoTracking()
                .Where(x => userIds.Contains(x.TenantId))
                .ToDictionaryAsync(x => x.TenantId, x => (Avg: (decimal?)x.AvgRating, Count: (int?)x.ReviewCount), ct)
            : new Dictionary<int, (decimal? Avg, int? Count)>();

        var tenantPenaltyCounts = userIds.Count > 0
            ? await _context.Penalties
                .AsNoTracking()
                .Where(p => p.TenantId != null && userIds.Contains(p.TenantId.Value) && p.Type != "Ban")
                .GroupBy(p => p.TenantId!.Value)
                .Select(g => new { UserId = g.Key, Count = g.Count() })
                .ToDictionaryAsync(x => x.UserId, x => x.Count, ct)
            : new Dictionary<int, int>();

        var landlordPenaltyCounts = userIds.Count > 0
            ? await _context.Penalties
                .AsNoTracking()
                .Where(p => p.LandlordId != null && userIds.Contains(p.LandlordId.Value) && p.Type != "Ban")
                .GroupBy(p => p.LandlordId!.Value)
                .Select(g => new { UserId = g.Key, Count = g.Count() })
                .ToDictionaryAsync(x => x.UserId, x => x.Count, ct)
            : new Dictionary<int, int>();

        var items = users.Select(u =>
        {
            var userRole = u.IsAdmin ? "Admin"
                         : u.IsLandlord ? "Landlord"
                         : u.IsTenant ? "Tenant"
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
                BanEndAt = AppClock.AsUtc(u.BanEndAt),
                IsPermanentBan = u.IsPermanentBan,
                PriorPenaltyCount = penaltyCount,
                AvgRating = avg,
                ReviewCount = cnt
            };
        }).ToList();

        return PagedResult<UserListItemDto>.Create(items, totalCount, safePage, safePageSize);
    }

    public async Task<UserListItemDto> CreateAdminAsync(CreateAdminDto dto, CancellationToken ct = default)
    {
        var roleInput = string.IsNullOrWhiteSpace(dto.Role) ? "Admin" : dto.Role.Trim();
        string targetRole;
        if (roleInput.Equals("Admin", StringComparison.OrdinalIgnoreCase))
            targetRole = "Admin";
        else if (roleInput.Equals("Landlord", StringComparison.OrdinalIgnoreCase))
            targetRole = "Landlord";
        else
            throw new BadRequestException("Admins can only create Admin or Landlord accounts.");

        if (dto.DateOfBirth.HasValue)
        {
            var today = AppClock.LocalToday;
            if (dto.DateOfBirth.Value < new DateOnly(1900, 1, 1) || dto.DateOfBirth.Value > today)
                throw new BadRequestException("Date of birth must be between 1900-01-01 and today.");
        }

        var normalizedEmail = dto.Email.Trim().ToLowerInvariant();
        var normalizedUserName = dto.UserName.Trim();

        if (await _context.Users.AsNoTracking().AnyAsync(u => u.Email == normalizedEmail, ct))
            throw new ConflictException("Email already exists.");

        if (await _context.Users.AsNoTracking().AnyAsync(u => u.UserName == normalizedUserName, ct))
            throw new ConflictException("Username already exists.");

        await using var transaction = await _context.Database.BeginTransactionAsync(ct);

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
        await _context.SaveChangesAsync(ct);

        if (targetRole == "Admin")
            _context.Admins.Add(new Admin { UserId = user.UserId });
        else
            _context.Landlords.Add(new Landlord { UserId = user.UserId });

        await _context.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);

        _logger.LogInformation("Created new {Role} account User {UserId} ({UserName}).", targetRole, user.UserId, user.UserName);

        return new UserListItemDto
        {
            UserId = user.UserId,
            FullName = $"{user.Fname} {user.Lname}",
            UserName = user.UserName,
            Email = user.Email,
            Phone = user.Phone,
            Role = targetRole,
            AccountStatus = user.AccountStatus,
            IsBanned = false,
            IsPermanentBan = false,
            PriorPenaltyCount = 0
        };
    }

    public async Task<UserListItemDto> UpdateUserStatusAsync(
        int targetUserId,
        int actingAdminId,
        UpdateUserStatusDto dto,
        CancellationToken ct = default)
    {
        if (targetUserId == actingAdminId)
            throw new BadRequestException("You cannot modify your own account status.");

        var rawStatus = dto.Status?.Trim() ?? string.Empty;
        if (rawStatus.Equals("Banned", StringComparison.OrdinalIgnoreCase))
            throw new BadRequestException("To ban a user, use the Ban User workflow (requires at least one prior non-ban penalty).");

        if (!AllowedAdminStatuses.TryGetValue(rawStatus, out var normalizedStatus))
            throw new BadRequestException("Account status must be 'Active', 'Suspended', or 'Deactivated'.");

        var user = await _context.Users
            .Include(u => u.Admin)
            .Include(u => u.Landlord)
            .Include(u => u.Tenant)
            .FirstOrDefaultAsync(u => u.UserId == targetUserId, ct);

        if (user == null)
            throw new NotFoundException("User not found.");

        if (user.Admin != null)
            throw new ForbiddenException("Cannot change the account status of an administrator account.");

        if (user.IsBanned)
            throw new BadRequestException("This user is currently banned. Lift their active ban before updating account status.");

        user.AccountStatus = normalizedStatus;
        await _context.SaveChangesAsync(ct);
        _userAuthCache.Evict(user.UserId);

        _logger.LogInformation(
            "Admin {AdminId} updated User {TargetUserId} AccountStatus to {Status}.",
            actingAdminId,
            targetUserId,
            normalizedStatus);

        var priorPenaltyCount = await _context.Penalties
            .AsNoTracking()
            .CountAsync(p => (p.TenantId == user.UserId || p.LandlordId == user.UserId) && p.Type != "Ban", ct);

        var role = user.Landlord != null ? "Landlord"
                 : user.Tenant != null ? "Tenant"
                 : "Unknown";

        return new UserListItemDto
        {
            UserId = user.UserId,
            FullName = $"{user.Fname} {user.Lname}",
            UserName = user.UserName,
            Email = user.Email,
            Phone = user.Phone,
            Role = role,
            AccountStatus = user.AccountStatus,
            IsBanned = user.IsBanned,
            BanEndAt = AppClock.AsUtc(user.BanEndAt),
            IsPermanentBan = user.IsPermanentBan,
            PriorPenaltyCount = priorPenaltyCount
        };
    }
}
