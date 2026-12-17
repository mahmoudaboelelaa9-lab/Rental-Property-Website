using System.Security.Cryptography;
using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Rental_Property_website.Data;
using Rental_Property_website.DTOs.Auth;
using Rental_Property_website.Exceptions;
using Rental_Property_website.Models;
using Rental_Property_website.Security;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Services.Implementations;

public class AuthService : IAuthService
{
    private readonly AppDbContext _context;
    private readonly ITokenService _tokenService;
    private readonly EmailService _emailService;
    private readonly IMemoryCache _cache;
    private readonly ITokenRevocationStore _tokenRevocationStore;
    private readonly IUserAuthCache _userAuthCache;

    private const int OtpExpiryMinutes = 10;
    private const int ResendCooldownSeconds = 60;
    private const int MaxVerifyAttempts = 5;

    private static readonly Regex GmailRegex =
        new(@"^[a-zA-Z0-9._%+-]+@gmail\.com$", RegexOptions.IgnoreCase | RegexOptions.Compiled);

    public AuthService(
        AppDbContext context,
        ITokenService tokenService,
        EmailService emailService,
        IMemoryCache cache,
        ITokenRevocationStore tokenRevocationStore,
        IUserAuthCache userAuthCache)
    {
        _context = context;
        _tokenService = tokenService;
        _emailService = emailService;
        _cache = cache;
        _tokenRevocationStore = tokenRevocationStore;
        _userAuthCache = userAuthCache;
    }

    private sealed class PendingRegistration
    {
        public string FName { get; set; } = string.Empty;
        public string LName { get; set; } = string.Empty;
        public string UserName { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;
        public string PasswordHash { get; set; } = string.Empty;
        public string? Phone { get; set; }
        public DateOnly? DateOfBirth { get; set; }
        public string Role { get; set; } = "Tenant";
        public string OtpCode { get; set; } = string.Empty;
        public DateTime ExpiresAtUtc { get; set; }
        public DateTime LastSentAtUtc { get; set; }
        public int FailedAttempts { get; set; }
    }

    private static string CacheKey(string normalizedEmail) => $"pending_reg:{normalizedEmail}";

    private static string GenerateSixDigitOtp() =>
        RandomNumberGenerator.GetInt32(100000, 1000000).ToString();

    public async Task<RegisterPendingResponseDto> RegisterAsync(RegisterDto dto)
    {
        var role = dto.Role.Trim();
        if (role != "Tenant" && role != "Landlord")
            throw new BadRequestException("Role must be 'Tenant' or 'Landlord'.");

        var normalizedEmail = dto.Email.Trim().ToLower();
        if (!GmailRegex.IsMatch(normalizedEmail))
            throw new BadRequestException("Only valid @gmail.com email addresses are allowed.");

        var normalizedUserName = dto.UserName.Trim();

        if (dto.DateOfBirth.HasValue)
        {
            var today = AppClock.LocalToday;
            if (dto.DateOfBirth.Value < new DateOnly(1900, 1, 1) || dto.DateOfBirth.Value > today)
                throw new BadRequestException("Date of birth must be between 1900-01-01 and today.");
        }

        if (await _context.Users.AnyAsync(u => u.Email.ToLower() == normalizedEmail))
            throw new ConflictException("This Gmail address is already registered.");

        if (await _context.Users.AnyAsync(u => u.UserName.ToLower() == normalizedUserName.ToLower()))
            throw new ConflictException("Username already exists.");

        var tempUser = new User { UserName = normalizedUserName, Email = normalizedEmail };
        var passwordHash = _tokenService.HashPassword(tempUser, dto.Password);
        var otpCode = GenerateSixDigitOtp();
        var now = DateTime.UtcNow;

        var pending = new PendingRegistration
        {
            FName = dto.FName.Trim(),
            LName = dto.LName.Trim(),
            UserName = normalizedUserName,
            Email = normalizedEmail,
            PasswordHash = passwordHash,
            Phone = string.IsNullOrWhiteSpace(dto.Phone) ? null : dto.Phone.Trim(),
            DateOfBirth = dto.DateOfBirth,
            Role = role,
            OtpCode = otpCode,
            ExpiresAtUtc = now.AddMinutes(OtpExpiryMinutes),
            LastSentAtUtc = now,
            FailedAttempts = 0
        };

        await _emailService.SendOtpEmailAsync(normalizedEmail, $"{pending.FName} {pending.LName}", otpCode);

        _cache.Set(CacheKey(normalizedEmail), pending, TimeSpan.FromMinutes(OtpExpiryMinutes));

        return new RegisterPendingResponseDto
        {
            Message = "Verification code sent to your Gmail.",
            Email = normalizedEmail,
            ExpiresInMinutes = OtpExpiryMinutes
        };
    }

    public async Task<AuthResponseDto> VerifyOtpAsync(VerifyOtpDto dto)
    {
        var normalizedEmail = dto.Email.Trim().ToLower();
        var key = CacheKey(normalizedEmail);

        if (!_cache.TryGetValue<PendingRegistration>(key, out var pending) || pending == null)
            throw new BadRequestException("Verification code expired or not found. Please register again.");

        if (DateTime.UtcNow > pending.ExpiresAtUtc)
        {
            _cache.Remove(key);
            throw new BadRequestException("Verification code has expired. Please request a new one.");
        }

        if (pending.OtpCode != dto.OtpCode.Trim())
        {
            pending.FailedAttempts++;
            if (pending.FailedAttempts >= MaxVerifyAttempts)
            {
                _cache.Remove(key);
                throw new BadRequestException("Too many invalid attempts. Please register again.");
            }

            var remainingTime = pending.ExpiresAtUtc - DateTime.UtcNow;
            if (remainingTime > TimeSpan.Zero)
                _cache.Set(key, pending, remainingTime);

            throw new BadRequestException($"Invalid verification code. {MaxVerifyAttempts - pending.FailedAttempts} attempts left.");
        }

        if (await _context.Users.AnyAsync(u => u.Email.ToLower() == pending.Email))
        {
            _cache.Remove(key);
            throw new ConflictException("This Gmail address is already registered.");
        }

        if (await _context.Users.AnyAsync(u => u.UserName.ToLower() == pending.UserName.ToLower()))
        {
            _cache.Remove(key);
            throw new ConflictException("Username was just taken. Please register with another username.");
        }

        await using var transaction = await _context.Database.BeginTransactionAsync();
        try
        {
            var user = new User
            {
                Fname = pending.FName,
                Lname = pending.LName,
                UserName = pending.UserName,
                Email = pending.Email,
                Password = pending.PasswordHash,
                Phone = pending.Phone,
                DateOfBirth = pending.DateOfBirth,
                AccountStatus = "Active",
                IsBanned = false,
                IsPermanentBan = false,
                BanEndAt = null
            };

            _context.Users.Add(user);
            await _context.SaveChangesAsync();

            if (pending.Role == "Tenant")
                _context.Tenants.Add(new Tenant { UserId = user.UserId });
            else
                _context.Landlords.Add(new Landlord { UserId = user.UserId });

            await _context.SaveChangesAsync();
            await transaction.CommitAsync();

            _cache.Remove(key);

            return new AuthResponseDto
            {
                Token = _tokenService.GenerateToken(user, pending.Role),
                UserId = user.UserId,
                FName = user.Fname,
                LName = user.Lname,
                FullName = $"{user.Fname} {user.Lname}",
                UserName = user.UserName,
                Email = user.Email,
                Phone = user.Phone,
                DateOfBirth = user.DateOfBirth,
                Role = pending.Role,
                AccountStatus = user.AccountStatus
            };
        }
        catch
        {
            await transaction.RollbackAsync();
            throw;
        }
    }

    public async Task<string> ResendOtpAsync(ResendOtpDto dto)
    {
        var normalizedEmail = dto.Email.Trim().ToLower();
        var key = CacheKey(normalizedEmail);

        if (!_cache.TryGetValue<PendingRegistration>(key, out var pending) || pending == null)
            throw new BadRequestException("No pending registration found. Please fill out the signup form again.");

        var elapsed = (DateTime.UtcNow - pending.LastSentAtUtc).TotalSeconds;
        if (elapsed < ResendCooldownSeconds)
        {
            var waitSeconds = (int)Math.Ceiling(ResendCooldownSeconds - elapsed);
            throw new TooManyRequestsException($"Please wait {waitSeconds} seconds before requesting a new code.");
        }

        pending.OtpCode = GenerateSixDigitOtp();
        pending.ExpiresAtUtc = DateTime.UtcNow.AddMinutes(OtpExpiryMinutes);
        pending.LastSentAtUtc = DateTime.UtcNow;
        pending.FailedAttempts = 0;

        await _emailService.SendOtpEmailAsync(normalizedEmail, $"{pending.FName} {pending.LName}", pending.OtpCode);

        _cache.Set(key, pending, TimeSpan.FromMinutes(OtpExpiryMinutes));
        return "A new verification code has been sent to your Gmail.";
    }

    public async Task<AuthResponseDto> LoginAsync(LoginDto dto)
    {
        var identifier = dto.Identifier.Trim().ToLower();

        // Step 1: Verify credentials FIRST before revealing any ban status
        var user = await _context.Users
            .Include(u => u.Admin)
            .Include(u => u.Landlord)
            .Include(u => u.Tenant)
            .FirstOrDefaultAsync(u =>
                u.UserName.ToLower() == identifier ||
                u.Email.ToLower() == identifier);

        if (user == null || !_tokenService.VerifyPassword(user, dto.Password))
            throw new UnauthorizedException("Invalid username/email or password.");

        // Step 2: Check Ban Status AFTER password succeeds
        if (user.IsBanned)
        {
            var now = AppClock.LocalNow;

            if (user.IsPermanentBan)
            {
                var reason = await GetLatestActiveBanReasonAsync(user.UserId);
                throw new ForbiddenException(
                    "Your account has been permanently banned.",
                    "USER_BANNED_PERMANENT",
                    new
                    {
                        code = "USER_BANNED_PERMANENT",
                        message = "Your account has been permanently banned.",
                        reason,
                        isPermanent = true,
                        banEndAt = (DateTime?)null
                    });
            }

            if (user.BanEndAt.HasValue && user.BanEndAt.Value > now)
            {
                var reason = await GetLatestActiveBanReasonAsync(user.UserId);
                var msg = $"Your account is banned until {user.BanEndAt.Value:yyyy-MM-dd HH:mm}.";
                throw new ForbiddenException(
                    msg,
                    "USER_BANNED_TEMPORARY",
                    new
                    {
                        code = "USER_BANNED_TEMPORARY",
                        message = msg,
                        reason,
                        isPermanent = false,
                        banEndAt = user.BanEndAt.Value
                    });
            }

            // Expired temporary ban: automatically unban inside a transaction before issuing JWT
            await using var tx = await _context.Database.BeginTransactionAsync();
            if (user.AccountStatus == "Banned")
                user.AccountStatus = "Active";
            user.IsBanned = false;
            user.IsPermanentBan = false;
            user.BanEndAt = null;

            var activeBans = await _context.Penalties
                .Where(p => p.Type == "Ban" && p.BanStatus == "Active" && (p.TenantId == user.UserId || p.LandlordId == user.UserId))
                .ToListAsync();

            foreach (var ban in activeBans)
                ban.BanStatus = "Expired";

            await _context.SaveChangesAsync();
            await tx.CommitAsync();
            _userAuthCache.Evict(user.UserId);
        }

        // Step 3: Check non-ban Account_Status
        if (!string.Equals(user.AccountStatus, "Active", StringComparison.OrdinalIgnoreCase))
        {
            var msg = $"Your account is currently {user.AccountStatus}.";
            throw new ForbiddenException(
                msg,
                "ACCOUNT_INACTIVE",
                new { code = "ACCOUNT_INACTIVE", message = msg, status = user.AccountStatus });
        }

        var role = user.Admin != null ? "Admin"
                 : user.Landlord != null ? "Landlord"
                 : user.Tenant != null ? "Tenant"
                 : "Unknown";

        return new AuthResponseDto
        {
            Token = _tokenService.GenerateToken(user, role),
            UserId = user.UserId,
            FName = user.Fname,
            LName = user.Lname,
            FullName = $"{user.Fname} {user.Lname}",
            UserName = user.UserName,
            Email = user.Email,
            Phone = user.Phone,
            DateOfBirth = user.DateOfBirth,
            Role = role,
            AccountStatus = user.AccountStatus
        };
    }

    public void Logout(string? jti, DateTimeOffset? expiresAtUtc)
    {
        if (string.IsNullOrWhiteSpace(jti))
            return;

        _tokenRevocationStore.Revoke(
            jti,
            expiresAtUtc ?? DateTimeOffset.UtcNow.AddDays(7));
    }

    private Task<string?> GetLatestActiveBanReasonAsync(int userId)
    {
        return _context.Penalties
            .AsNoTracking()
            .Where(p => p.Type == "Ban" && p.BanStatus == "Active" && (p.TenantId == userId || p.LandlordId == userId))
            .OrderByDescending(p => p.IssuedAt)
            .Select(p => p.Reason)
            .FirstOrDefaultAsync();
    }
}
