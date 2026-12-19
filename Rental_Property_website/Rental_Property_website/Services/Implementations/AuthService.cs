using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Rental_Property_website.Data;
using Rental_Property_website.DTOs.Auth;
using Rental_Property_website.Exceptions;
using Rental_Property_website.Models;
using Rental_Property_website.Security;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Services.Implementations
{
    public class AuthService : IAuthService
    {
        private const int OtpExpiryMinutes = 10;
        private const int ResendCooldownSeconds = 60;
        private const int MaxVerifyAttempts = 5;

        private static readonly Regex GmailRegex = new Regex(
            @"^[a-zA-Z0-9._%+-]+@gmail\.com$",
            RegexOptions.IgnoreCase | RegexOptions.Compiled);

        private readonly AppDbContext _context;
        private readonly ITokenService _tokenService;
        private readonly IEmailService _emailService;
        private readonly IMemoryCache _cache;
        private readonly ITokenRevocationStore _tokenRevocationStore;
        private readonly IUserAuthCache _userAuthCache;
        private readonly ILogger<AuthService> _logger;

        public AuthService(
            AppDbContext context,
            ITokenService tokenService,
            IEmailService emailService,
            IMemoryCache cache,
            ITokenRevocationStore tokenRevocationStore,
            IUserAuthCache userAuthCache,
            ILogger<AuthService> logger)
        {
            _context = context;
            _tokenService = tokenService;
            _emailService = emailService;
            _cache = cache;
            _tokenRevocationStore = tokenRevocationStore;
            _userAuthCache = userAuthCache;
            _logger = logger;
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

        private static string CacheKey(string normalizedEmail)
        {
            return $"pending_reg:{normalizedEmail}";
        }

        private static string GenerateSixDigitOtp()
        {
            return RandomNumberGenerator.GetInt32(100000, 1000000).ToString();
        }

        private static bool ConstantTimeEquals(string expected, string actual)
        {
            var expectedBytes = Encoding.UTF8.GetBytes(expected);
            var actualBytes = Encoding.UTF8.GetBytes(actual);
            return CryptographicOperations.FixedTimeEquals(expectedBytes, actualBytes);
        }

        private static string ResolveUserRole(User user)
        {
            if (user.Admin != null)
            {
                return "Admin";
            }

            if (user.Landlord != null)
            {
                return "Landlord";
            }

            if (user.Tenant != null)
            {
                return "Tenant";
            }

            return "Unknown";
        }

        public async Task<RegisterPendingResponseDto> RegisterAsync(RegisterDto dto, CancellationToken ct = default)
        {
            var role = dto.Role.Trim();
            if (role != "Tenant" && role != "Landlord")
            {
                throw new BadRequestException("Role must be 'Tenant' or 'Landlord'.");
            }

            var normalizedEmail = dto.Email.Trim().ToLowerInvariant();
            if (!GmailRegex.IsMatch(normalizedEmail))
            {
                throw new BadRequestException("Only valid @gmail.com email addresses are allowed.");
            }

            var normalizedUserName = dto.UserName.Trim();

            if (dto.DateOfBirth.HasValue)
            {
                var today = AppClock.LocalToday;
                if (dto.DateOfBirth.Value < new DateOnly(1900, 1, 1) || dto.DateOfBirth.Value > today)
                {
                    throw new BadRequestException("Date of birth must be between 1900-01-01 and today.");
                }
            }

            var emailExists = await _context.Users
                .AsNoTracking()
                .AnyAsync(u => u.Email == normalizedEmail, ct);

            if (emailExists)
            {
                throw new ConflictException("This Gmail address is already registered.");
            }

            var userNameExists = await _context.Users
                .AsNoTracking()
                .AnyAsync(u => u.UserName == normalizedUserName, ct);

            if (userNameExists)
            {
                throw new ConflictException("Username already exists.");
            }

            var tempUser = new User
            {
                UserName = normalizedUserName,
                Email = normalizedEmail
            };

            var passwordHash = _tokenService.HashPassword(tempUser, dto.Password);
            var otpCode = GenerateSixDigitOtp();
            var now = DateTime.UtcNow;

            string? phone = null;
            if (!string.IsNullOrWhiteSpace(dto.Phone))
            {
                phone = dto.Phone.Trim();
            }

            var pending = new PendingRegistration
            {
                FName = dto.FName.Trim(),
                LName = dto.LName.Trim(),
                UserName = normalizedUserName,
                Email = normalizedEmail,
                PasswordHash = passwordHash,
                Phone = phone,
                DateOfBirth = dto.DateOfBirth,
                Role = role,
                OtpCode = otpCode,
                ExpiresAtUtc = now.AddMinutes(OtpExpiryMinutes),
                LastSentAtUtc = now,
                FailedAttempts = 0
            };

            await _emailService.SendOtpEmailAsync(normalizedEmail, $"{pending.FName} {pending.LName}", otpCode, ct);

            _cache.Set(CacheKey(normalizedEmail), pending, TimeSpan.FromMinutes(OtpExpiryMinutes));
            _logger.LogInformation("Registration OTP dispatched for {Email} as role {Role}.", normalizedEmail, role);

            return new RegisterPendingResponseDto
            {
                Message = "Verification code sent to your Gmail.",
                Email = normalizedEmail,
                ExpiresInMinutes = OtpExpiryMinutes
            };
        }

        public async Task<AuthResponseDto> VerifyOtpAsync(VerifyOtpDto dto, CancellationToken ct = default)
        {
            var normalizedEmail = dto.Email.Trim().ToLowerInvariant();
            var key = CacheKey(normalizedEmail);

            if (!_cache.TryGetValue<PendingRegistration>(key, out var pending) || pending == null)
            {
                throw new BadRequestException("Verification code expired or not found. Please register again.");
            }

            if (DateTime.UtcNow > pending.ExpiresAtUtc)
            {
                _cache.Remove(key);
                throw new BadRequestException("Verification code has expired. Please request a new one.");
            }

            if (!ConstantTimeEquals(pending.OtpCode, dto.OtpCode.Trim()))
            {
                pending.FailedAttempts++;
                if (pending.FailedAttempts >= MaxVerifyAttempts)
                {
                    _cache.Remove(key);
                    _logger.LogWarning("OTP verification locked out after max attempts for {Email}.", normalizedEmail);
                    throw new BadRequestException("Too many invalid attempts. Please register again.");
                }

                var remainingTime = pending.ExpiresAtUtc - DateTime.UtcNow;
                if (remainingTime > TimeSpan.Zero)
                {
                    _cache.Set(key, pending, remainingTime);
                }

                _logger.LogInformation(
                    "Invalid OTP attempt {Attempt}/{Max} for {Email}.",
                    pending.FailedAttempts,
                    MaxVerifyAttempts,
                    normalizedEmail);
                throw new BadRequestException($"Invalid verification code. {MaxVerifyAttempts - pending.FailedAttempts} attempts left.");
            }

            var emailExists = await _context.Users
                .AsNoTracking()
                .AnyAsync(u => u.Email == pending.Email, ct);

            if (emailExists)
            {
                _cache.Remove(key);
                throw new ConflictException("This Gmail address is already registered.");
            }

            var userNameExists = await _context.Users
                .AsNoTracking()
                .AnyAsync(u => u.UserName == pending.UserName, ct);

            if (userNameExists)
            {
                _cache.Remove(key);
                throw new ConflictException("Username was just taken. Please register with another username.");
            }

            await using var transaction = await _context.Database.BeginTransactionAsync(ct);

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
            await _context.SaveChangesAsync(ct);

            if (pending.Role == "Tenant")
            {
                _context.Tenants.Add(new Tenant { UserId = user.UserId });
            }
            else
            {
                _context.Landlords.Add(new Landlord { UserId = user.UserId });
            }

            await _context.SaveChangesAsync(ct);
            await transaction.CommitAsync(ct);

            _cache.Remove(key);
            _logger.LogInformation("Registered new {Role} account User {UserId} ({UserName}).", pending.Role, user.UserId, user.UserName);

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

        public async Task<string> ResendOtpAsync(ResendOtpDto dto, CancellationToken ct = default)
        {
            var normalizedEmail = dto.Email.Trim().ToLowerInvariant();
            var key = CacheKey(normalizedEmail);

            if (!_cache.TryGetValue<PendingRegistration>(key, out var pending) || pending == null)
            {
                throw new BadRequestException("No pending registration found. Please fill out the signup form again.");
            }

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

            await _emailService.SendOtpEmailAsync(normalizedEmail, $"{pending.FName} {pending.LName}", pending.OtpCode, ct);

            _cache.Set(key, pending, TimeSpan.FromMinutes(OtpExpiryMinutes));
            _logger.LogInformation("Resent registration OTP for {Email}.", normalizedEmail);
            return "A new verification code has been sent to your Gmail.";
        }

        public async Task<AuthResponseDto> LoginAsync(LoginDto dto, CancellationToken ct = default)
        {
            var identifier = dto.Identifier.Trim();

            // Step 1: Verify credentials FIRST before revealing any ban status
            var user = await _context.Users
                .Include(u => u.Admin)
                .Include(u => u.Landlord)
                .Include(u => u.Tenant)
                .FirstOrDefaultAsync(u =>
                    u.UserName == identifier
                    || u.Email == identifier, ct);

            if (user == null || !_tokenService.VerifyPassword(user, dto.Password))
            {
                _logger.LogWarning("Failed login attempt for identifier {Identifier}.", identifier);
                throw new UnauthorizedException("Invalid username/email or password.");
            }

            // Step 2: Check Ban Status AFTER password succeeds
            if (user.IsBanned)
            {
                var now = AppClock.UtcNowSeconds;

                if (user.IsPermanentBan)
                {
                    var reason = await GetLatestActiveBanReasonAsync(user.UserId, ct);
                    _logger.LogWarning("Blocked login for permanently banned User {UserId}.", user.UserId);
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
                    var banEndUtc = AppClock.AsUtc(user.BanEndAt.Value);
                    var reason = await GetLatestActiveBanReasonAsync(user.UserId, ct);
                    var msg = $"Your account is banned until {AppClock.ToLocalTime(banEndUtc):yyyy-MM-dd HH:mm}.";
                    _logger.LogWarning("Blocked login for temporarily banned User {UserId} until {BanEndAt}.", user.UserId, banEndUtc);
                    throw new ForbiddenException(
                        msg,
                        "USER_BANNED_TEMPORARY",
                        new
                        {
                            code = "USER_BANNED_TEMPORARY",
                            message = msg,
                            reason,
                            isPermanent = false,
                            banEndAt = banEndUtc
                        });
                }

                // Expired temporary ban: automatically unban inside a transaction before issuing JWT
                await using var tx = await _context.Database.BeginTransactionAsync(ct);

                if (user.AccountStatus == "Banned")
                {
                    user.AccountStatus = "Active";
                }

                user.IsBanned = false;
                user.IsPermanentBan = false;
                user.BanEndAt = null;

                var activeBans = await _context.Penalties
                    .Where(p => p.Type == "Ban"
                        && p.BanStatus == "Active"
                        && (p.TenantId == user.UserId || p.LandlordId == user.UserId))
                    .ToListAsync(ct);

                foreach (var ban in activeBans)
                {
                    ban.BanStatus = "Expired";
                }

                await _context.SaveChangesAsync(ct);
                await tx.CommitAsync(ct);
                _userAuthCache.Evict(user.UserId);
                _logger.LogInformation("Automatically unbanned User {UserId} upon login after ban expiry.", user.UserId);
            }

            // Step 3: Check non-ban Account_Status
            if (!string.Equals(user.AccountStatus, "Active", StringComparison.OrdinalIgnoreCase))
            {
                var msg = $"Your account is currently {user.AccountStatus}.";
                _logger.LogWarning("Blocked login for inactive User {UserId} ({Status}).", user.UserId, user.AccountStatus);
                throw new ForbiddenException(
                    msg,
                    "ACCOUNT_INACTIVE",
                    new { code = "ACCOUNT_INACTIVE", message = msg, status = user.AccountStatus });
            }

            var role = ResolveUserRole(user);

            _logger.LogInformation("User {UserId} ({Role}) logged in successfully.", user.UserId, role);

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
            {
                return;
            }

            var expiry = expiresAtUtc ?? DateTimeOffset.UtcNow.AddDays(7);
            _tokenRevocationStore.Revoke(jti, expiry);
            _logger.LogInformation("Revoked JWT token {Jti} on logout.", jti);
        }

        private Task<string?> GetLatestActiveBanReasonAsync(int userId, CancellationToken ct)
        {
            return _context.Penalties
                .AsNoTracking()
                .Where(p => p.Type == "Ban"
                    && p.BanStatus == "Active"
                    && (p.TenantId == userId || p.LandlordId == userId))
                .OrderByDescending(p => p.IssuedAt)
                .Select(p => p.Reason)
                .FirstOrDefaultAsync(ct);
        }
    }
}
