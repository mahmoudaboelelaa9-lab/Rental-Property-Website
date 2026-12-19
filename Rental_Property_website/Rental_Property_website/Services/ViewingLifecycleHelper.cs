using Microsoft.EntityFrameworkCore;
using Rental_Property_website.Data;

namespace Rental_Property_website.Services
{
    public static class ViewingLifecycleHelper
    {
        public static async Task<int> SyncElapsedViewingsAsync(AppDbContext context, CancellationToken ct = default)
        {
            var now = AppClock.LocalNow;
            var today = DateOnly.FromDateTime(now);
            var nowTime = TimeOnly.FromDateTime(now);

            var elapsedViewings = await context.PropertyViewings
                .Where(v =>
                    (v.Status == "Scheduled" || v.Status == "Cancelled")
                    && (v.ViewingDate < today || (v.ViewingDate == today && v.ViewingTime <= nowTime)))
                .ToListAsync(ct);

            if (elapsedViewings.Count == 0)
            {
                return 0;
            }

            var ownsTransaction = context.Database.CurrentTransaction == null;
            await using var tx = ownsTransaction ? await context.Database.BeginTransactionAsync(ct) : null;

            foreach (var viewing in elapsedViewings)
            {
                if (viewing.Status == "Scheduled")
                {
                    viewing.Status = "Completed";
                }
                else if (viewing.Status == "Cancelled")
                {
                    viewing.Status = "No-Show";
                }
            }

            await context.SaveChangesAsync(ct);

            if (tx != null)
            {
                await tx.CommitAsync(ct);
            }

            return elapsedViewings.Count;
        }
    }
}
