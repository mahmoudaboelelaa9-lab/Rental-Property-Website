using System.Data;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Rental_Property_website.Data;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Users;
using Rental_Property_website.Exceptions;
using Rental_Property_website.Models;
using Rental_Property_website.Security;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Services.Implementations
{
    public class UserService : IUserService
    {
        private readonly AppDbContext _context;
        private readonly ITokenService _tokenService;
        private readonly IUserAuthCache _userAuthCache;
        private readonly ILogger<UserService> _logger;

        private static bool IsCurrentlyBanned(bool isBanned, bool isPermanentBan, DateTime? banEndAt, DateTime utcNow)
            => isBanned && (isPermanentBan || (banEndAt.HasValue && AppClock.AsUtc(banEndAt.Value) > utcNow));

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

        private sealed class RatingSummary
        {
            public decimal? AvgRating { get; init; }
            public int? ReviewCount { get; init; }
        }

        private static int? CalculateAge(DateOnly? dob)
        {
            if (!dob.HasValue)
            {
                return null;
            }

            var today = AppClock.LocalToday;
            var age = today.Year - dob.Value.Year;
            if (dob.Value > today.AddYears(-age))
            {
                age--;
            }

            return age;
        }

        private static string ResolveRole(bool isAdmin, bool isLandlord, bool isTenant)
        {
            if (isAdmin)
            {
                return "Admin";
            }

            if (isLandlord)
            {
                return "Landlord";
            }

            if (isTenant)
            {
                return "Tenant";
            }

            return "Unknown";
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
                    u.IsBanned,
                    u.BanEndAt,
                    u.IsPermanentBan,
                    IsAdmin = u.Admin != null,
                    IsLandlord = u.Landlord != null,
                    IsTenant = u.Tenant != null
                })
                .FirstOrDefaultAsync(ct);

            if (user == null)
            {
                throw new NotFoundException("User not found.");
            }

            var role = ResolveRole(user.IsAdmin, user.IsLandlord, user.IsTenant);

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

            var isCurrentlyBanned = IsCurrentlyBanned(user.IsBanned, user.IsPermanentBan, user.BanEndAt, DateTime.UtcNow);

            var visibleEmail = string.Empty;
            DateOnly? visibleDob = null;
            int? visibleAge = null;
            DateTime? visibleBanEndAt = null;
            if (canViewPrivate)
            {
                visibleEmail = user.Email;
                visibleDob = user.DateOfBirth;
                visibleAge = CalculateAge(user.DateOfBirth);
                if (isCurrentlyBanned && !user.IsPermanentBan)
                {
                    visibleBanEndAt = AppClock.AsUtc(user.BanEndAt);
                }
            }

            string? visiblePhone = null;
            if (canViewPrivate || role == "Landlord")
            {
                visiblePhone = user.Phone;
            }

            return new UserProfileDto
            {
                UserId = user.UserId,
                FName = user.Fname,
                LName = user.Lname,
                FullName = user.FullName,
                UserName = user.UserName,
                Email = visibleEmail,
                Phone = visiblePhone,
                DateOfBirth = visibleDob,
                Age = visibleAge,
                Role = role,
                IsBanned = canViewPrivate && isCurrentlyBanned,
                BanEndAt = visibleBanEndAt,
                IsPermanentBan = canViewPrivate && isCurrentlyBanned && user.IsPermanentBan,
                ReviewCount = reviewCount,
                AvgRating = avgRating,
                RecentReviews = recentReviews
            };
        }

        public async Task<UserProfileDto> UpdateMyProfileAsync(int userId, UpdateProfileDto dto, CancellationToken ct = default)
        {
            var user = await _context.Users
                .FirstOrDefaultAsync(u => u.UserId == userId, ct);

            if (user == null)
            {
                throw new NotFoundException("User not found.");
            }

            var fName = dto.FName.Trim();
            var lName = dto.LName.Trim();
            if (string.IsNullOrEmpty(fName) || string.IsNullOrEmpty(lName))
            {
                throw new BadRequestException("First name and last name are required.");
            }

            if (dto.DateOfBirth.HasValue)
            {
                var today = AppClock.LocalToday;
                if (dto.DateOfBirth.Value < new DateOnly(1900, 1, 1) || dto.DateOfBirth.Value > today)
                {
                    throw new BadRequestException("Date of birth must be between 1900-01-01 and today.");
                }
            }

            string? phone = null;
            if (!string.IsNullOrWhiteSpace(dto.Phone))
            {
                phone = dto.Phone.Trim();
            }

            user.Fname = fName;
            user.Lname = lName;
            user.Phone = phone;
            user.DateOfBirth = dto.DateOfBirth;

            await _context.SaveChangesAsync(ct);
            _logger.LogInformation("User {UserId} updated their personal profile.", userId);

            return await GetProfileAsync(userId, callerUserId: userId, callerRole: null, ct);
        }

        public async Task ChangePasswordAsync(int userId, ChangePasswordDto dto, CancellationToken ct = default)
        {
            var user = await _context.Users
                .FirstOrDefaultAsync(u => u.UserId == userId, ct);

            if (user == null)
            {
                throw new NotFoundException("User not found.");
            }

            if (!_tokenService.VerifyPassword(user, dto.CurrentPassword))
            {
                throw new BadRequestException("Current password is incorrect.");
            }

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

            var query = _context.Users
                .AsNoTracking()
                .AsQueryable();

            if (!string.IsNullOrWhiteSpace(role))
            {
                var normalizedRole = role.Trim().ToLowerInvariant();
                switch (normalizedRole)
                {
                    case "admin":
                        query = query.Where(u => u.Admin != null);
                        break;
                    case "landlord":
                        query = query.Where(u => u.Landlord != null);
                        break;
                    case "tenant":
                        query = query.Where(u => u.Tenant != null);
                        break;
                }
            }

            var utcNow = DateTime.UtcNow;

            if (!string.IsNullOrWhiteSpace(status))
            {
                var normalizedStatus = status.Trim();
                if (normalizedStatus.Equals("Active", StringComparison.OrdinalIgnoreCase)
                    || normalizedStatus.Equals("Not Banned", StringComparison.OrdinalIgnoreCase)
                    || normalizedStatus.Equals("NotBanned", StringComparison.OrdinalIgnoreCase))
                {
                    query = query.Where(u => !(u.IsBanned && (u.IsPermanentBan || (u.BanEndAt != null && u.BanEndAt > utcNow))));
                }
                else if (normalizedStatus.Equals("Banned", StringComparison.OrdinalIgnoreCase))
                {
                    query = query.Where(u => u.IsBanned && (u.IsPermanentBan || (u.BanEndAt != null && u.BanEndAt > utcNow)));
                }
                else
                {
                    throw new BadRequestException("Invalid user status filter. Allowed values are 'Active' or 'Banned'.");
                }
            }

            if (isBanned.HasValue)
            {
                if (isBanned.Value)
                {
                    query = query.Where(u => u.IsBanned && (u.IsPermanentBan || (u.BanEndAt != null && u.BanEndAt > utcNow)));
                }
                else
                {
                    query = query.Where(u => !(u.IsBanned && (u.IsPermanentBan || (u.BanEndAt != null && u.BanEndAt > utcNow))));
                }
            }

            var searchTokens = SearchQueryHelper.Tokenize(search);
            foreach (var rawToken in searchTokens)
            {
                var token = rawToken;
                query = query.Where(u =>
                    (u.Fname + " " + u.Lname).ToLower().Contains(token)
                    || u.Fname.ToLower().Contains(token)
                    || u.Lname.ToLower().Contains(token)
                    || u.UserName.ToLower().Contains(token)
                    || u.Email.ToLower().Contains(token));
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
                    u.IsBanned,
                    u.BanEndAt,
                    u.IsPermanentBan,
                    IsAdmin = u.Admin != null,
                    IsLandlord = u.Landlord != null,
                    IsTenant = u.Tenant != null
                })
                .ToListAsync(ct);

            var userIds = users.Select(u => u.UserId).ToList();

            var landlordRatings = new Dictionary<int, RatingSummary>();
            var tenantRatings = new Dictionary<int, RatingSummary>();
            var tenantPenaltyCounts = new Dictionary<int, int>();
            var landlordPenaltyCounts = new Dictionary<int, int>();

            if (userIds.Count > 0)
            {
                landlordRatings = await _context.VwLandlordRatings
                    .AsNoTracking()
                    .Where(x => userIds.Contains(x.LandlordId))
                    .ToDictionaryAsync(
                        x => x.LandlordId,
                        x => new RatingSummary { AvgRating = x.AvgRating, ReviewCount = x.ReviewCount },
                        ct);

                tenantRatings = await _context.VwTenantRatings
                    .AsNoTracking()
                    .Where(x => userIds.Contains(x.TenantId))
                    .ToDictionaryAsync(
                        x => x.TenantId,
                        x => new RatingSummary { AvgRating = x.AvgRating, ReviewCount = x.ReviewCount },
                        ct);

                tenantPenaltyCounts = await _context.Penalties
                    .AsNoTracking()
                    .Where(p => p.TenantId != null && userIds.Contains(p.TenantId.Value) && p.Type != "Ban")
                    .GroupBy(p => p.TenantId!.Value)
                    .Select(g => new { UserId = g.Key, Count = g.Count() })
                    .ToDictionaryAsync(x => x.UserId, x => x.Count, ct);

                landlordPenaltyCounts = await _context.Penalties
                    .AsNoTracking()
                    .Where(p => p.LandlordId != null && userIds.Contains(p.LandlordId.Value) && p.Type != "Ban")
                    .GroupBy(p => p.LandlordId!.Value)
                    .Select(g => new { UserId = g.Key, Count = g.Count() })
                    .ToDictionaryAsync(x => x.UserId, x => x.Count, ct);
            }

            var items = new List<UserListItemDto>();
            foreach (var u in users)
            {
                var userRole = ResolveRole(u.IsAdmin, u.IsLandlord, u.IsTenant);

                decimal? avg = null;
                int? cnt = null;
                var penaltyCount = 0;

                if (userRole == "Landlord")
                {
                    if (landlordRatings.TryGetValue(u.UserId, out var landlordRating))
                    {
                        avg = landlordRating.AvgRating;
                        cnt = landlordRating.ReviewCount;
                    }

                    landlordPenaltyCounts.TryGetValue(u.UserId, out penaltyCount);
                }
                else if (userRole == "Tenant")
                {
                    if (tenantRatings.TryGetValue(u.UserId, out var tenantRating))
                    {
                        avg = tenantRating.AvgRating;
                        cnt = tenantRating.ReviewCount;
                    }

                    tenantPenaltyCounts.TryGetValue(u.UserId, out penaltyCount);
                }

                var isCurrentlyBanned = IsCurrentlyBanned(u.IsBanned, u.IsPermanentBan, u.BanEndAt, utcNow);

                items.Add(new UserListItemDto
                {
                    UserId = u.UserId,
                    FullName = $"{u.Fname} {u.Lname}",
                    UserName = u.UserName,
                    Email = u.Email,
                    Phone = u.Phone,
                    Role = userRole,
                    IsBanned = isCurrentlyBanned,
                    BanEndAt = isCurrentlyBanned && !u.IsPermanentBan ? AppClock.AsUtc(u.BanEndAt) : null,
                    IsPermanentBan = isCurrentlyBanned && u.IsPermanentBan,
                    PriorPenaltyCount = penaltyCount,
                    AvgRating = avg,
                    ReviewCount = cnt
                });
            }

            return PagedResult<UserListItemDto>.Create(items, totalCount, safePage, safePageSize);
        }

        public async Task<UserListItemDto> CreateAdminAsync(CreateAdminDto dto, CancellationToken ct = default)
        {
            if (dto.DateOfBirth.HasValue)
            {
                var today = AppClock.LocalToday;
                if (dto.DateOfBirth.Value < new DateOnly(1900, 1, 1) || dto.DateOfBirth.Value > today)
                {
                    throw new BadRequestException("Date of birth must be between 1900-01-01 and today.");
                }
            }

            var normalizedEmail = dto.Email.Trim().ToLowerInvariant();
            var normalizedUserName = dto.UserName.Trim();

            var emailExists = await _context.Users
                .AsNoTracking()
                .AnyAsync(u => u.Email == normalizedEmail, ct);

            if (emailExists)
            {
                throw new ConflictException("Email already exists.");
            }

            var userNameExists = await _context.Users
                .AsNoTracking()
                .AnyAsync(u => u.UserName == normalizedUserName, ct);

            if (userNameExists)
            {
                throw new ConflictException("Username already exists.");
            }

            await using var transaction = await _context.Database.BeginTransactionAsync(ct);

            string? phone = null;
            if (!string.IsNullOrWhiteSpace(dto.Phone))
            {
                phone = dto.Phone.Trim();
            }

            var user = new User
            {
                Fname = dto.FName.Trim(),
                Lname = dto.LName.Trim(),
                UserName = normalizedUserName,
                Email = normalizedEmail,
                Phone = phone,
                DateOfBirth = dto.DateOfBirth,
                IsBanned = false,
                IsPermanentBan = false,
                BanEndAt = null
            };
            user.Password = _tokenService.HashPassword(user, dto.Password);

            _context.Users.Add(user);
            await _context.SaveChangesAsync(ct);

            _context.Admins.Add(new Admin { UserId = user.UserId });

            await _context.SaveChangesAsync(ct);
            await transaction.CommitAsync(ct);

            _logger.LogInformation("Created new Admin account User {UserId} ({UserName}).", user.UserId, user.UserName);

            return new UserListItemDto
            {
                UserId = user.UserId,
                FullName = $"{user.Fname} {user.Lname}",
                UserName = user.UserName,
                Email = user.Email,
                Phone = user.Phone,
                Role = "Admin",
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
            {
                throw new BadRequestException("You cannot modify your own account status.");
            }

            var rawStatus = dto.Status?.Trim() ?? string.Empty;
            if (rawStatus.Equals("Banned", StringComparison.OrdinalIgnoreCase))
            {
                throw new BadRequestException("To ban a user, use POST /api/admin/bans (requires at least one prior non-ban penalty).");
            }

            if (!rawStatus.Equals("Active", StringComparison.OrdinalIgnoreCase))
            {
                throw new BadRequestException("User status must be 'Active' (to lift an active ban) or 'Banned' (via POST /api/admin/bans).");
            }

            await using var tx = await _context.Database.BeginTransactionAsync(ct);

            await _context.Database.ExecuteSqlRawAsync(
                "SELECT [User_ID] FROM [dbo].[Users] WITH (UPDLOCK, HOLDLOCK) WHERE [User_ID] = @UserId",
                new object[] { new SqlParameter("@UserId", SqlDbType.Int) { Value = targetUserId } },
                ct);

            var user = await _context.Users
                .Include(u => u.Admin)
                .Include(u => u.Landlord)
                .Include(u => u.Tenant)
                .FirstOrDefaultAsync(u => u.UserId == targetUserId, ct);

            if (user == null)
            {
                throw new NotFoundException("User not found.");
            }

            if (user.Admin != null)
            {
                throw new ForbiddenException("Cannot change the account status of an administrator account.");
            }

            var activeBans = await _context.Penalties
                .Where(p => p.Type == "Ban"
                    && p.BanStatus == "Active"
                    && (p.TenantId == user.UserId || p.LandlordId == user.UserId))
                .ToListAsync(ct);

            var utcNow = AppClock.UtcNowSeconds;
            if (user.IsBanned || activeBans.Count > 0)
            {
                user.IsBanned = false;
                user.IsPermanentBan = false;
                user.BanEndAt = null;

                foreach (var ban in activeBans)
                {
                    ban.BanStatus = "Lifted";
                }

                await _context.SaveChangesAsync(ct);
                await tx.CommitAsync(ct);
                _userAuthCache.Evict(user.UserId);

                _logger.LogInformation(
                    "Admin {AdminId} set User {TargetUserId} to Active (lifted active ban) at {LiftedAtUtc:O}.",
                    actingAdminId,
                    targetUserId,
                    utcNow);
            }
            else
            {
                await tx.CommitAsync(ct);
            }

            var priorPenaltyCount = await _context.Penalties
                .AsNoTracking()
                .CountAsync(p => (p.TenantId == user.UserId || p.LandlordId == user.UserId) && p.Type != "Ban", ct);

            var role = ResolveRole(user.Admin != null, user.Landlord != null, user.Tenant != null);

            return new UserListItemDto
            {
                UserId = user.UserId,
                FullName = $"{user.Fname} {user.Lname}",
                UserName = user.UserName,
                Email = user.Email,
                Phone = user.Phone,
                Role = role,
                IsBanned = false,
                BanEndAt = null,
                IsPermanentBan = false,
                PriorPenaltyCount = priorPenaltyCount
            };
        }
    }
}
