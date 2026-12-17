using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Rental_Property_website.Data;
using Rental_Property_website.Security;
using Rental_Property_website.Services;

namespace Rental_Property_website.Middleware;

public sealed class BanCheckMiddleware
{
    private readonly RequestDelegate _next;
    private readonly ILogger<BanCheckMiddleware> _logger;

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase
    };

    public BanCheckMiddleware(RequestDelegate next, ILogger<BanCheckMiddleware> logger)
    {
        _next = next;
        _logger = logger;
    }

    public async Task InvokeAsync(
        HttpContext context,
        AppDbContext db,
        ITokenRevocationStore tokenRevocationStore,
        IUserAuthCache userAuthCache)
    {
        var ct = context.RequestAborted;

        if (context.User.Identity?.IsAuthenticated == true)
        {
            var jti = context.User.FindFirstValue(JwtRegisteredClaimNames.Jti);
            if (!string.IsNullOrWhiteSpace(jti) && tokenRevocationStore.IsRevoked(jti))
            {
                _logger.LogInformation(
                    "Rejected revoked JWT {Jti} on {Method} {Path} (TraceId: {TraceId}).",
                    jti,
                    context.Request.Method,
                    context.Request.Path,
                    context.TraceIdentifier);

                await WriteProblemAsync(
                    context,
                    StatusCodes.Status401Unauthorized,
                    "Unauthorized",
                    "Session has been logged out.",
                    "TOKEN_REVOKED",
                    extensions: null,
                    ct);
                return;
            }

            // Always allow logout to revoke the active token even if the account was just banned/deactivated.
            if (context.Request.Path.StartsWithSegments("/api/auth/logout", StringComparison.OrdinalIgnoreCase))
            {
                await _next(context);
                return;
            }

            var idClaim = context.User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (int.TryParse(idClaim, out var userId))
            {
                if (!userAuthCache.TryGet(userId, out var state) || state == null)
                {
                    state = await LoadUserAuthStateAsync(db, userId, ct);
                    if (state != null)
                        userAuthCache.Set(userId, state);
                }

                if (state != null)
                {
                    var now = DateTime.UtcNow;

                    if (state.IsBanned && !state.IsPermanentBan && (!state.BanEndAt.HasValue || state.BanEndAt.Value <= now))
                    {
                        var user = await db.Users.FirstOrDefaultAsync(u => u.UserId == userId, ct);
                        if (user != null && user.IsBanned && !user.IsPermanentBan && (!user.BanEndAt.HasValue || user.BanEndAt.Value <= now))
                        {
                            await using var tx = await db.Database.BeginTransactionAsync(ct);
                            if (user.AccountStatus == "Banned")
                                user.AccountStatus = "Active";
                            user.IsBanned = false;
                            user.IsPermanentBan = false;
                            user.BanEndAt = null;

                            var activeBans = await db.Penalties
                                .Where(p => p.Type == "Ban" && p.BanStatus == "Active" && (p.TenantId == userId || p.LandlordId == userId))
                                .ToListAsync(ct);

                            foreach (var ban in activeBans)
                                ban.BanStatus = "Expired";

                            await db.SaveChangesAsync(ct);
                            await tx.CommitAsync(ct);

                            userAuthCache.Evict(userId);
                            state = new CachedUserAuthState(user.AccountStatus, false, false, null, null);
                            userAuthCache.Set(userId, state);

                            _logger.LogInformation(
                                "Auto-unbanned User {UserId} on request after temporary ban expiry.",
                                userId);
                        }
                    }

                    if (state.IsBanned)
                    {
                        var banEndUtc = state.BanEndAt.HasValue ? AppClock.AsUtc(state.BanEndAt.Value) : (DateTime?)null;
                        var detail = state.IsPermanentBan
                            ? "Your account has been permanently banned."
                            : banEndUtc.HasValue
                                ? $"Your account is banned until {AppClock.ToLocalTime(banEndUtc.Value):yyyy-MM-dd HH:mm}."
                                : "Your account is temporarily banned.";
                        var code = state.IsPermanentBan ? "USER_BANNED_PERMANENT" : "USER_BANNED_TEMPORARY";

                        _logger.LogWarning(
                            "Blocked banned User {UserId} ({BanCode}) on {Method} {Path} (TraceId: {TraceId}).",
                            userId,
                            code,
                            context.Request.Method,
                            context.Request.Path,
                            context.TraceIdentifier);

                        await WriteProblemAsync(
                            context,
                            StatusCodes.Status403Forbidden,
                            "Forbidden",
                            detail,
                            code,
                            new Dictionary<string, object?>
                            {
                                ["reason"] = state.BanReason,
                                ["isPermanent"] = state.IsPermanentBan,
                                ["banEndAt"] = state.IsPermanentBan ? null : banEndUtc
                            },
                            ct);
                        return;
                    }

                    if (!string.Equals(state.AccountStatus, "Active", StringComparison.OrdinalIgnoreCase))
                    {
                        var detail = $"Your account is currently {state.AccountStatus}.";

                        _logger.LogWarning(
                            "Blocked inactive User {UserId} ({AccountStatus}) on {Method} {Path} (TraceId: {TraceId}).",
                            userId,
                            state.AccountStatus,
                            context.Request.Method,
                            context.Request.Path,
                            context.TraceIdentifier);

                        await WriteProblemAsync(
                            context,
                            StatusCodes.Status403Forbidden,
                            "Forbidden",
                            detail,
                            "ACCOUNT_INACTIVE",
                            new Dictionary<string, object?>
                            {
                                ["status"] = state.AccountStatus
                            },
                            ct);
                        return;
                    }
                }
            }
        }

        await _next(context);
    }

    private static async Task WriteProblemAsync(
        HttpContext context,
        int statusCode,
        string title,
        string detail,
        string code,
        Dictionary<string, object?>? extensions,
        CancellationToken ct)
    {
        var problem = new ProblemDetails
        {
            Type = $"https://httpstatuses.com/{statusCode}",
            Title = title,
            Status = statusCode,
            Detail = detail,
            Instance = context.Request.Path
        };

        problem.Extensions["traceId"] = context.TraceIdentifier;
        problem.Extensions["code"] = code;
        problem.Extensions["message"] = detail;

        if (extensions != null)
        {
            foreach (var kvp in extensions)
                problem.Extensions[kvp.Key] = kvp.Value;
        }

        context.Response.StatusCode = statusCode;
        context.Response.ContentType = "application/problem+json";
        await context.Response.WriteAsync(JsonSerializer.Serialize(problem, JsonOptions), ct);
    }

    private static async Task<CachedUserAuthState?> LoadUserAuthStateAsync(AppDbContext db, int userId, CancellationToken ct)
    {
        var user = await db.Users
            .AsNoTracking()
            .Where(u => u.UserId == userId)
            .Select(u => new
            {
                u.AccountStatus,
                u.IsBanned,
                u.IsPermanentBan,
                u.BanEndAt
            })
            .FirstOrDefaultAsync(ct);

        if (user == null)
            return null;

        string? banReason = null;
        if (user.IsBanned)
        {
            banReason = await db.Penalties
                .AsNoTracking()
                .Where(p => p.Type == "Ban" && p.BanStatus == "Active" && (p.TenantId == userId || p.LandlordId == userId))
                .OrderByDescending(p => p.IssuedAt)
                .Select(p => p.Reason)
                .FirstOrDefaultAsync(ct);
        }

        return new CachedUserAuthState(
            user.AccountStatus,
            user.IsBanned,
            user.IsPermanentBan,
            user.BanEndAt,
            banReason);
    }
}
