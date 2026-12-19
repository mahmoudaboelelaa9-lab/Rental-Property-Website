using System.Data;
using System.Net;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Rental_Property_website.Data;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Governance;
using Rental_Property_website.Exceptions;
using Rental_Property_website.Models;
using Rental_Property_website.Security;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Services.Implementations
{
    public class BanService : IBanService
    {
        private readonly AppDbContext _context;
        private readonly IUserAuthCache _userAuthCache;
        private readonly IBackgroundNotificationQueue _notificationQueue;
        private readonly ILogger<BanService> _logger;

        public BanService(
            AppDbContext context,
            IUserAuthCache userAuthCache,
            IBackgroundNotificationQueue notificationQueue,
            ILogger<BanService> logger)
        {
            _context = context;
            _userAuthCache = userAuthCache;
            _notificationQueue = notificationQueue;
            _logger = logger;
        }

        public async Task<BanRecordDto> IssueBanAsync(int adminId, IssueBanDto dto, CancellationToken ct = default)
        {
            var isAdmin = await _context.Admins
                .AsNoTracking()
                .AnyAsync(a => a.UserId == adminId, ct);

            if (!isAdmin)
            {
                throw new ForbiddenException("Access denied. Only admins can issue user bans.");
            }

            var cleanedReason = dto.Reason?.Trim() ?? string.Empty;
            if (cleanedReason.Length < 3 || cleanedReason.Length > 300)
            {
                throw new BadRequestException("Ban reason must be between 3 and 300 characters.");
            }

            if (dto.ComplaintId.HasValue)
            {
                var complaintInfo = await _context.Complaints
                    .AsNoTracking()
                    .Where(c => c.ComplaintId == dto.ComplaintId.Value)
                    .Select(c => new
                    {
                        c.Status,
                        TenantId = c.Lease.Application.TenantId,
                        LandlordId = c.Lease.Application.Property.LandlordId
                    })
                    .FirstOrDefaultAsync(ct);

                if (complaintInfo == null)
                {
                    throw new NotFoundException("Referenced complaint was not found.");
                }

                if (complaintInfo.Status == "Resolved")
                {
                    throw new BadRequestException("Cannot issue a penalty or ban from a resolved complaint.");
                }

                if (dto.UserId != complaintInfo.TenantId && dto.UserId != complaintInfo.LandlordId)
                {
                    throw new BadRequestException("Complaint-linked bans can only target the Tenant or Landlord of that complaint's lease.");
                }
            }

            var now = AppClock.UtcNowSeconds;
            DateTime? banEndAt = null;

            if (!dto.IsPermanentBan)
            {
                if (!dto.BanEndAt.HasValue)
                {
                    throw new BadRequestException("A future ban end date and time is required for a temporary ban.");
                }

                var normalizedEnd = AppClock.ToUtc(dto.BanEndAt.Value);
                if (normalizedEnd <= now)
                {
                    throw new BadRequestException("Temporary ban end date and time must be in the future.");
                }

                banEndAt = normalizedEnd;
            }

            await using var tx = await _context.Database.BeginTransactionAsync(ct);

            await _context.Database.ExecuteSqlRawAsync(
                "SELECT [User_ID] FROM [dbo].[Users] WITH (UPDLOCK, HOLDLOCK) WHERE [User_ID] = @UserId",
                new object[] { new SqlParameter("@UserId", SqlDbType.Int) { Value = dto.UserId } },
                ct);

            var user = await _context.Users
                .Include(u => u.Admin)
                .Include(u => u.Tenant)
                .Include(u => u.Landlord)
                .FirstOrDefaultAsync(u => u.UserId == dto.UserId, ct);

            if (user == null)
            {
                throw new NotFoundException("User not found.");
            }

            if (user.Admin != null)
            {
                throw new BadRequestException("Administrator accounts cannot be banned.");
            }

            var isTenant = user.Tenant != null;
            var isLandlord = user.Landlord != null;
            if (!isTenant && !isLandlord)
            {
                throw new BadRequestException("Only Tenant and Landlord accounts can be banned.");
            }

            // MANDATORY BAN-REQUIRES-PENALTY PREREQUISITE
            var hasPriorPenalty = await _context.Penalties.AnyAsync(p =>
                (p.TenantId == user.UserId || p.LandlordId == user.UserId)
                && p.Type != "Ban", ct);

            if (!hasPriorPenalty)
            {
                throw new BadRequestException("Cannot ban user: at least one prior non-ban penalty is required.");
            }

            // Auto-expire any stale temporary ban on this user before checking active ban conflict
            if (user.IsBanned && !user.IsPermanentBan && (!user.BanEndAt.HasValue || user.BanEndAt.Value <= now))
            {
                if (user.AccountStatus == "Banned")
                {
                    user.AccountStatus = "Active";
                }

                user.IsBanned = false;
                user.IsPermanentBan = false;
                user.BanEndAt = null;

                var staleBans = await _context.Penalties
                    .Where(p => p.Type == "Ban"
                        && p.BanStatus == "Active"
                        && (p.TenantId == user.UserId || p.LandlordId == user.UserId))
                    .ToListAsync(ct);

                foreach (var stale in staleBans)
                {
                    stale.BanStatus = "Expired";
                }

                await _context.SaveChangesAsync(ct);
            }

            var hasActiveBanRecord = await _context.Penalties.AnyAsync(p =>
                p.Type == "Ban"
                && p.BanStatus == "Active"
                && (p.TenantId == user.UserId || p.LandlordId == user.UserId), ct);

            if (user.IsBanned || hasActiveBanRecord)
            {
                throw new ConflictException("This user already has an active ban.");
            }

            int? tenantTargetId = null;
            int? landlordTargetId = null;
            if (isTenant)
            {
                tenantTargetId = user.UserId;
            }
            else
            {
                landlordTargetId = user.UserId;
            }

            DateTime? storedBanEndAt = banEndAt;
            if (dto.IsPermanentBan)
            {
                storedBanEndAt = null;
            }

            var banPenalty = new Penalty
            {
                TenantId = tenantTargetId,
                LandlordId = landlordTargetId,
                InvoiceId = null,
                ComplaintId = dto.ComplaintId,
                AdminId = adminId,
                Type = "Ban",
                Amount = 0m,
                Reason = cleanedReason,
                IssuedAt = now,
                BanStartAt = now,
                BanEndAt = storedBanEndAt,
                IsPermanentBan = dto.IsPermanentBan,
                BanStatus = "Active",
                BanLiftedAt = null,
                BanLiftedBy = null
            };

            _context.Penalties.Add(banPenalty);

            user.AccountStatus = "Banned";
            user.IsBanned = true;
            user.IsPermanentBan = dto.IsPermanentBan;
            user.BanEndAt = storedBanEndAt;

            await _context.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);

            _userAuthCache.Evict(user.UserId);

            var banTypeLabel = "Temporary";
            if (dto.IsPermanentBan)
            {
                banTypeLabel = "Permanent";
            }

            _logger.LogWarning(
                "Admin {AdminId} issued {BanType} ban (Penalty {PenaltyId}) for User {UserId}. Reason: {Reason}.",
                adminId,
                banTypeLabel,
                banPenalty.PenaltyId,
                user.UserId,
                cleanedReason);

            string htmlBody;
            if (dto.IsPermanentBan)
            {
                htmlBody = $"<p>Hi {WebUtility.HtmlEncode(user.Fname)},</p><p>Your Sakan account has been permanently banned.</p><p><strong>Reason:</strong> {WebUtility.HtmlEncode(cleanedReason)}</p>";
            }
            else
            {
                htmlBody = $"<p>Hi {WebUtility.HtmlEncode(user.Fname)},</p><p>Your Sakan account has been temporarily banned until <strong>{AppClock.ToLocalTime(banEndAt!.Value):yyyy-MM-dd HH:mm}</strong>.</p><p><strong>Reason:</strong> {WebUtility.HtmlEncode(cleanedReason)}</p>";
            }

            await TryQueueNotificationAsync(user.Email, "Sakan Account Suspension Notice", htmlBody);

            return await LoadBanByPenaltyIdAsync(banPenalty.PenaltyId, ct);
        }

        public async Task<PagedResult<BanRecordDto>> GetBansAsync(
            bool? activeOnly = null,
            string? search = null,
            int page = 1,
            int pageSize = 20,
            CancellationToken ct = default)
        {
            // Keep active/expired statuses accurate in real time before reading
            await SyncExpiredBansAsync(ct);

            var safePage = Math.Max(1, page);
            var safePageSize = Math.Clamp(pageSize, 1, PaginationParams.MaxPageSize);

            var query = _context.Penalties
                .AsNoTracking()
                .Where(p => p.Type == "Ban");

            if (activeOnly == true)
            {
                query = query.Where(p => p.BanStatus == "Active");
            }
            else if (activeOnly == false)
            {
                query = query.Where(p => p.BanStatus != "Active");
            }

            var searchTokens = SearchQueryHelper.Tokenize(search);
            foreach (var rawToken in searchTokens)
            {
                var token = rawToken;
                query = query.Where(p =>
                    (p.Reason != null && p.Reason.ToLower().Contains(token))
                    || (p.Tenant != null && (
                        (p.Tenant.User.Fname + " " + p.Tenant.User.Lname).ToLower().Contains(token)
                        || p.Tenant.User.Fname.ToLower().Contains(token)
                        || p.Tenant.User.Lname.ToLower().Contains(token)
                        || p.Tenant.User.UserName.ToLower().Contains(token)
                        || p.Tenant.User.Email.ToLower().Contains(token)))
                    || (p.Landlord != null && (
                        (p.Landlord.User.Fname + " " + p.Landlord.User.Lname).ToLower().Contains(token)
                        || p.Landlord.User.Fname.ToLower().Contains(token)
                        || p.Landlord.User.Lname.ToLower().Contains(token)
                        || p.Landlord.User.UserName.ToLower().Contains(token)
                        || p.Landlord.User.Email.ToLower().Contains(token)))
                    || (p.Admin.User.Fname + " " + p.Admin.User.Lname).ToLower().Contains(token)
                    || p.Admin.User.UserName.ToLower().Contains(token));
            }

            var totalCount = await query.CountAsync(ct);
            var rawItems = await QueryBanRows(query)
                .OrderByDescending(b => b.BanStatus == "Active")
                .ThenByDescending(b => b.IssuedAt)
                .ThenByDescending(b => b.PenaltyId)
                .Skip((safePage - 1) * safePageSize)
                .Take(safePageSize)
                .ToListAsync(ct);

            var userIds = rawItems
                .Select(r => r.TenantId ?? r.LandlordId ?? 0)
                .Where(id => id > 0)
                .Distinct()
                .ToList();

            var priorCounts = await GetPriorPenaltyCountsAsync(userIds, ct);

            var mappedItems = new List<BanRecordDto>();
            foreach (var row in rawItems)
            {
                mappedItems.Add(MapBanDto(row, priorCounts));
            }

            return PagedResult<BanRecordDto>.Create(mappedItems, totalCount, safePage, safePageSize);
        }

        public async Task<BanRecordDto> LiftBanAsync(int userId, int adminId, CancellationToken ct = default)
        {
            var isAdmin = await _context.Admins
                .AsNoTracking()
                .AnyAsync(a => a.UserId == adminId, ct);

            if (!isAdmin)
            {
                throw new ForbiddenException("Access denied. Only admins can lift user bans.");
            }

            await using var tx = await _context.Database.BeginTransactionAsync(ct);

            await _context.Database.ExecuteSqlRawAsync(
                "SELECT [User_ID] FROM [dbo].[Users] WITH (UPDLOCK, HOLDLOCK) WHERE [User_ID] = @UserId",
                new object[] { new SqlParameter("@UserId", SqlDbType.Int) { Value = userId } },
                ct);

            var user = await _context.Users
                .FirstOrDefaultAsync(u => u.UserId == userId, ct);

            if (user == null)
            {
                throw new NotFoundException("User not found.");
            }

            var activeBans = await _context.Penalties
                .Where(p => p.Type == "Ban"
                    && p.BanStatus == "Active"
                    && (p.TenantId == userId || p.LandlordId == userId))
                .OrderByDescending(p => p.IssuedAt)
                .ToListAsync(ct);

            if (!user.IsBanned && activeBans.Count == 0)
            {
                throw new BadRequestException("This user does not have an active ban.");
            }

            var now = AppClock.UtcNowSeconds;
            foreach (var ban in activeBans)
            {
                ban.BanStatus = "Lifted";
                ban.BanLiftedAt = now;
                ban.BanLiftedBy = adminId;
            }

            if (user.AccountStatus == "Banned")
            {
                user.AccountStatus = "Active";
            }

            user.IsBanned = false;
            user.IsPermanentBan = false;
            user.BanEndAt = null;

            await _context.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);

            _userAuthCache.Evict(userId);
            _logger.LogInformation("Admin {AdminId} lifted active ban for User {UserId}.", adminId, userId);

            await TryQueueNotificationAsync(
                user.Email,
                "Sakan Account Ban Lifted",
                $"<p>Hi {WebUtility.HtmlEncode(user.Fname)},</p><p>Your Sakan account suspension has been lifted by an administrator and your account is now active.</p>");

            if (activeBans.Count > 0)
            {
                return await LoadBanByPenaltyIdAsync(activeBans[0].PenaltyId, ct);
            }

            var latestBanId = await _context.Penalties
                .AsNoTracking()
                .Where(p => p.Type == "Ban" && (p.TenantId == userId || p.LandlordId == userId))
                .OrderByDescending(p => p.IssuedAt)
                .Select(p => (int?)p.PenaltyId)
                .FirstOrDefaultAsync(ct);

            if (latestBanId.HasValue)
            {
                return await LoadBanByPenaltyIdAsync(latestBanId.Value, ct);
            }

            return new BanRecordDto
            {
                UserId = user.UserId,
                UserFullName = $"{user.Fname} {user.Lname}",
                UserName = user.UserName,
                Email = user.Email,
                AccountStatus = user.AccountStatus,
                IsCurrentlyBanned = false,
                BanStatus = "Lifted"
            };
        }

        public async Task<int> SyncExpiredBansAsync(CancellationToken ct = default)
        {
            var now = AppClock.UtcNowSeconds;

            var expiredUsers = await _context.Users
                .Where(u => u.IsBanned && !u.IsPermanentBan && (u.BanEndAt == null || u.BanEndAt <= now))
                .ToListAsync(ct);

            var expiredUserIds = expiredUsers.Select(u => u.UserId).ToList();

            var orphanedExpiredBans = await _context.Penalties
                .Where(p => p.Type == "Ban"
                    && p.BanStatus == "Active"
                    && !p.IsPermanentBan
                    && p.BanEndAt != null
                    && p.BanEndAt <= now)
                .ToListAsync(ct);

            if (expiredUsers.Count == 0 && orphanedExpiredBans.Count == 0)
            {
                return 0;
            }

            await using var tx = await _context.Database.BeginTransactionAsync(ct);

            foreach (var user in expiredUsers)
            {
                if (user.AccountStatus == "Banned")
                {
                    user.AccountStatus = "Active";
                }

                user.IsBanned = false;
                user.IsPermanentBan = false;
                user.BanEndAt = null;
            }

            if (expiredUserIds.Count > 0)
            {
                var userActiveBans = await _context.Penalties
                    .Where(p => p.Type == "Ban"
                        && p.BanStatus == "Active"
                        && ((p.TenantId != null && expiredUserIds.Contains(p.TenantId.Value))
                            || (p.LandlordId != null && expiredUserIds.Contains(p.LandlordId.Value))))
                    .ToListAsync(ct);

                foreach (var ban in userActiveBans)
                {
                    ban.BanStatus = "Expired";
                }
            }

            foreach (var ban in orphanedExpiredBans)
            {
                ban.BanStatus = "Expired";
            }

            await _context.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);

            var affectedIds = expiredUserIds
                .Concat(orphanedExpiredBans.Select(b => b.TenantId ?? b.LandlordId ?? 0))
                .Where(id => id > 0)
                .Distinct();

            foreach (var uid in affectedIds)
            {
                _userAuthCache.Evict(uid);
            }

            if (expiredUsers.Count > 0)
            {
                return expiredUsers.Count;
            }

            return orphanedExpiredBans.Count;
        }

        private async Task TryQueueNotificationAsync(string? email, string subject, string htmlBody)
        {
            if (string.IsNullOrWhiteSpace(email))
            {
                return;
            }

            try
            {
                await _notificationQueue.EnqueueAsync(new BackgroundNotificationItem(email, subject, htmlBody));
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Could not enqueue notification email ({Subject}).", subject);
            }
        }

        private async Task<BanRecordDto> LoadBanByPenaltyIdAsync(int penaltyId, CancellationToken ct)
        {
            var penaltyQuery = _context.Penalties
                .AsNoTracking()
                .Where(p => p.PenaltyId == penaltyId);

            var row = await QueryBanRows(penaltyQuery).FirstOrDefaultAsync(ct);

            if (row == null)
            {
                throw new NotFoundException("Ban record not found.");
            }

            var userId = row.TenantId ?? row.LandlordId ?? 0;
            var userIdList = new List<int>();
            if (userId > 0)
            {
                userIdList.Add(userId);
            }

            var priorCounts = await GetPriorPenaltyCountsAsync(userIdList, ct);
            return MapBanDto(row, priorCounts);
        }

        private async Task<Dictionary<int, int>> GetPriorPenaltyCountsAsync(List<int> userIds, CancellationToken ct)
        {
            if (userIds.Count == 0)
            {
                return new Dictionary<int, int>();
            }

            var tenantCounts = await _context.Penalties
                .AsNoTracking()
                .Where(p => p.TenantId != null && userIds.Contains(p.TenantId.Value) && p.Type != "Ban")
                .GroupBy(p => p.TenantId!.Value)
                .Select(g => new { UserId = g.Key, Count = g.Count() })
                .ToDictionaryAsync(x => x.UserId, x => x.Count, ct);

            var landlordCounts = await _context.Penalties
                .AsNoTracking()
                .Where(p => p.LandlordId != null && userIds.Contains(p.LandlordId.Value) && p.Type != "Ban")
                .GroupBy(p => p.LandlordId!.Value)
                .Select(g => new { UserId = g.Key, Count = g.Count() })
                .ToDictionaryAsync(x => x.UserId, x => x.Count, ct);

            var merged = new Dictionary<int, int>(tenantCounts);
            foreach (var kv in landlordCounts)
            {
                merged[kv.Key] = merged.GetValueOrDefault(kv.Key) + kv.Value;
            }

            return merged;
        }

        private sealed class BanRow
        {
            public int PenaltyId { get; set; }
            public int? TenantId { get; set; }
            public string? TenantFullName { get; set; }
            public string? TenantUserName { get; set; }
            public string? TenantEmail { get; set; }
            public string? TenantAccountStatus { get; set; }
            public bool? TenantIsBanned { get; set; }
            public int? LandlordId { get; set; }
            public string? LandlordFullName { get; set; }
            public string? LandlordUserName { get; set; }
            public string? LandlordEmail { get; set; }
            public string? LandlordAccountStatus { get; set; }
            public bool? LandlordIsBanned { get; set; }
            public int? ComplaintId { get; set; }
            public string? ComplaintPropertyAddress { get; set; }
            public string? ComplaintDescription { get; set; }
            public int AdminId { get; set; }
            public string AdminName { get; set; } = string.Empty;
            public string? Reason { get; set; }
            public DateTime IssuedAt { get; set; }
            public DateTime? BanStartAt { get; set; }
            public DateTime? BanEndAt { get; set; }
            public bool IsPermanentBan { get; set; }
            public string? BanStatus { get; set; }
            public DateTime? BanLiftedAt { get; set; }
            public string? BanLiftedByName { get; set; }
        }

        private static IQueryable<BanRow> QueryBanRows(IQueryable<Penalty> query)
        {
            return query.Select(p => new BanRow
            {
                PenaltyId = p.PenaltyId,
                TenantId = p.TenantId,
                TenantFullName = p.Tenant != null ? p.Tenant.User.Fname + " " + p.Tenant.User.Lname : null,
                TenantUserName = p.Tenant != null ? p.Tenant.User.UserName : null,
                TenantEmail = p.Tenant != null ? p.Tenant.User.Email : null,
                TenantAccountStatus = p.Tenant != null ? p.Tenant.User.AccountStatus : null,
                TenantIsBanned = p.Tenant != null ? p.Tenant.User.IsBanned : null,
                LandlordId = p.LandlordId,
                LandlordFullName = p.Landlord != null ? p.Landlord.User.Fname + " " + p.Landlord.User.Lname : null,
                LandlordUserName = p.Landlord != null ? p.Landlord.User.UserName : null,
                LandlordEmail = p.Landlord != null ? p.Landlord.User.Email : null,
                LandlordAccountStatus = p.Landlord != null ? p.Landlord.User.AccountStatus : null,
                LandlordIsBanned = p.Landlord != null ? p.Landlord.User.IsBanned : null,
                ComplaintId = p.ComplaintId,
                ComplaintPropertyAddress = p.Complaint != null ? p.Complaint.Lease.Application.Property.Address : null,
                ComplaintDescription = p.Complaint != null ? p.Complaint.Description : null,
                AdminId = p.AdminId,
                AdminName = p.Admin.User.Fname + " " + p.Admin.User.Lname,
                Reason = p.Reason,
                IssuedAt = p.IssuedAt,
                BanStartAt = p.BanStartAt,
                BanEndAt = p.BanEndAt,
                IsPermanentBan = p.IsPermanentBan,
                BanStatus = p.BanStatus,
                BanLiftedAt = p.BanLiftedAt,
                BanLiftedByName = p.BanLiftedByNavigation != null
                    ? p.BanLiftedByNavigation.User.Fname + " " + p.BanLiftedByNavigation.User.Lname
                    : null
            });
        }

        private static BanRecordDto MapBanDto(BanRow r, Dictionary<int, int> priorCounts)
        {
            var isTenant = r.TenantId.HasValue;

            int userId;
            string userFullName;
            string userName;
            string email;
            string userRole;
            string accountStatus;
            bool isCurrentlyBanned;

            if (isTenant)
            {
                userId = r.TenantId!.Value;
                userFullName = r.TenantFullName ?? "Unknown Tenant";
                userName = r.TenantUserName ?? string.Empty;
                email = r.TenantEmail ?? string.Empty;
                userRole = "Tenant";
                accountStatus = r.TenantAccountStatus ?? "Active";
                isCurrentlyBanned = r.TenantIsBanned ?? false;
            }
            else
            {
                userId = r.LandlordId!.Value;
                userFullName = r.LandlordFullName ?? "Unknown Landlord";
                userName = r.LandlordUserName ?? string.Empty;
                email = r.LandlordEmail ?? string.Empty;
                userRole = "Landlord";
                accountStatus = r.LandlordAccountStatus ?? "Active";
                isCurrentlyBanned = r.LandlordIsBanned ?? false;
            }

            string? complaintSummary = null;
            if (r.ComplaintId.HasValue && r.ComplaintPropertyAddress != null)
            {
                var desc = r.ComplaintDescription ?? string.Empty;
                if (desc.Length > 70)
                {
                    desc = desc.Substring(0, 70) + "...";
                }

                complaintSummary = $"{r.ComplaintPropertyAddress} — {desc}";
            }

            var source = "Direct";
            if (r.ComplaintId.HasValue)
            {
                source = "Complaint";
            }

            return new BanRecordDto
            {
                PenaltyId = r.PenaltyId,
                UserId = userId,
                UserFullName = userFullName,
                UserName = userName,
                Email = email,
                UserRole = userRole,
                AccountStatus = accountStatus,
                IsCurrentlyBanned = isCurrentlyBanned,
                Reason = r.Reason,
                Source = source,
                ComplaintId = r.ComplaintId,
                ComplaintSummary = complaintSummary,
                AdminId = r.AdminId,
                AdminName = r.AdminName,
                IssuedAt = AppClock.AsUtc(r.IssuedAt),
                BanStartAt = AppClock.AsUtc(r.BanStartAt),
                BanEndAt = AppClock.AsUtc(r.BanEndAt),
                IsPermanentBan = r.IsPermanentBan,
                BanStatus = r.BanStatus,
                BanLiftedAt = AppClock.AsUtc(r.BanLiftedAt),
                BanLiftedByName = r.BanLiftedByName,
                PriorPenaltyCount = priorCounts.GetValueOrDefault(userId)
            };
        }
    }
}
