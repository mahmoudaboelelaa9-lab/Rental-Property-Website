using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Rental_Property_website.Data;
using Rental_Property_website.Security;
using Rental_Property_website.Services;

namespace Rental_Property_website.Middleware;

public sealed class BanCheckMiddleware
{
    private readonly RequestDelegate _next;

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase
    };

    public BanCheckMiddleware(RequestDelegate next)
    {
        _next = next;
    }

    public async Task InvokeAsync(
        HttpContext context,
        AppDbContext db,
        ITokenRevocationStore tokenRevocationStore,
        IUserAuthCache userAuthCache)
    {
        if (context.User.Identity?.IsAuthenticated == true)
        {
            var jti = context.User.FindFirstValue(JwtRegisteredClaimNames.Jti);
            if (!string.IsNullOrWhiteSpace(jti) && tokenRevocationStore.IsRevoked(jti))
            {
                context.Response.StatusCode = StatusCodes.Status401Unauthorized;
                context.Response.ContentType = "application/json";
                await context.Response.WriteAsync(JsonSerializer.Serialize(new
                {
                    code = "TOKEN_REVOKED",
                    message = "Session has been logged out."
                }, JsonOptions));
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
                    state = await LoadUserAuthStateAsync(db, userId);
                    if (state != null)
                        userAuthCache.Set(userId, state);
                }

                if (state != null)
                {
                    var now = AppClock.LocalNow;

                    if (state.IsBanned && !state.IsPermanentBan && (!state.BanEndAt.HasValue || state.BanEndAt.Value <= now))
                    {
                        var user = await db.Users.FirstOrDefaultAsync(u => u.UserId == userId);
                        if (user != null && user.IsBanned && !user.IsPermanentBan && (!user.BanEndAt.HasValue || user.BanEndAt.Value <= now))
                        {
                            await using var tx = await db.Database.BeginTransactionAsync();
                            if (user.AccountStatus == "Banned")
                                user.AccountStatus = "Active";
                            user.IsBanned = false;
                            user.IsPermanentBan = false;
                            user.BanEndAt = null;

                            var activeBans = await db.Penalties
                                .Where(p => p.Type == "Ban" && p.BanStatus == "Active" && (p.TenantId == userId || p.LandlordId == userId))
                                .ToListAsync();

                            foreach (var ban in activeBans)
                                ban.BanStatus = "Expired";

                            await db.SaveChangesAsync();
                            await tx.CommitAsync();

                            userAuthCache.Evict(userId);
                            state = new CachedUserAuthState(user.AccountStatus, false, false, null, null);
                            userAuthCache.Set(userId, state);
                        }
                    }

                    if (state.IsBanned)
                    {
                        object payload = state.IsPermanentBan
                            ? new
                            {
                                code = "USER_BANNED_PERMANENT",
                                message = "Your account has been permanently banned.",
                                reason = state.BanReason,
                                isPermanent = true,
                                banEndAt = (DateTime?)null
                            }
                            : new
                            {
                                code = "USER_BANNED_TEMPORARY",
                                message = $"Your account is banned until {state.BanEndAt:yyyy-MM-dd HH:mm}.",
                                reason = state.BanReason,
                                isPermanent = false,
                                banEndAt = state.BanEndAt
                            };

                        context.Response.StatusCode = StatusCodes.Status403Forbidden;
                        context.Response.ContentType = "application/json";
                        await context.Response.WriteAsync(JsonSerializer.Serialize(payload, JsonOptions));
                        return;
                    }

                    if (!string.Equals(state.AccountStatus, "Active", StringComparison.OrdinalIgnoreCase))
                    {
                        context.Response.StatusCode = StatusCodes.Status403Forbidden;
                        context.Response.ContentType = "application/json";
                        await context.Response.WriteAsync(JsonSerializer.Serialize(new
                        {
                            code = "ACCOUNT_INACTIVE",
                            message = $"Your account is currently {state.AccountStatus}.",
                            status = state.AccountStatus
                        }, JsonOptions));
                        return;
                    }
                }
            }
        }

        await _next(context);
    }

    private static async Task<CachedUserAuthState?> LoadUserAuthStateAsync(AppDbContext db, int userId)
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
            .FirstOrDefaultAsync();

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
                .FirstOrDefaultAsync();
        }

        return new CachedUserAuthState(
            user.AccountStatus,
            user.IsBanned,
            user.IsPermanentBan,
            user.BanEndAt,
            banReason);
    }
}
