using System.Security.Claims;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Rental_Property_website.Data;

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

    public async Task InvokeAsync(HttpContext context, AppDbContext db)
    {
        if (context.User.Identity?.IsAuthenticated == true)
        {
            var idClaim = context.User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (int.TryParse(idClaim, out var userId))
            {
                var user = await db.Users.FirstOrDefaultAsync(u => u.UserId == userId);
                if (user != null)
                {
                    var now = DateTime.UtcNow;

                    if (user.IsBanned && !user.IsPermanentBan && user.BanEndAt.HasValue && user.BanEndAt.Value <= now)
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
                    }

                    if (user.IsBanned)
                    {
                        var reason = await db.Penalties
                            .AsNoTracking()
                            .Where(p => p.Type == "Ban" && p.BanStatus == "Active" && (p.TenantId == userId || p.LandlordId == userId))
                            .OrderByDescending(p => p.IssuedAt)
                            .Select(p => p.Reason)
                            .FirstOrDefaultAsync();

                        object payload = user.IsPermanentBan
                            ? new
                            {
                                code = "USER_BANNED_PERMANENT",
                                message = "Your account has been permanently banned.",
                                reason,
                                isPermanent = true,
                                banEndAt = (DateTime?)null
                            }
                            : new
                            {
                                code = "USER_BANNED_TEMPORARY",
                                message = $"Your account is banned until {user.BanEndAt:yyyy-MM-dd HH:mm} UTC.",
                                reason,
                                isPermanent = false,
                                banEndAt = user.BanEndAt
                            };

                        context.Response.StatusCode = StatusCodes.Status403Forbidden;
                        context.Response.ContentType = "application/json";
                        await context.Response.WriteAsync(JsonSerializer.Serialize(payload, JsonOptions));
                        return;
                    }

                    if (!string.Equals(user.AccountStatus, "Active", StringComparison.OrdinalIgnoreCase))
                    {
                        context.Response.StatusCode = StatusCodes.Status403Forbidden;
                        context.Response.ContentType = "application/json";
                        await context.Response.WriteAsync(JsonSerializer.Serialize(new
                        {
                            code = "ACCOUNT_INACTIVE",
                            message = $"Your account is currently {user.AccountStatus}.",
                            status = user.AccountStatus
                        }, JsonOptions));
                        return;
                    }
                }
            }
        }

        await _next(context);
    }
}
