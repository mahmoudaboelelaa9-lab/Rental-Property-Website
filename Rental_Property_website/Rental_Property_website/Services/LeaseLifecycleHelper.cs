using Microsoft.EntityFrameworkCore;
using Rental_Property_website.Data;

namespace Rental_Property_website.Services
{
    public static class LeaseLifecycleHelper
    {
        public static async Task<int> SyncExpiredLeasesAsync(AppDbContext context, CancellationToken ct = default)
        {
            var today = AppClock.LocalToday;

            var expiredLeases = await context.LeaseContracts
                .Include(l => l.Application)
                    .ThenInclude(a => a.Property)
                .Where(l => (l.Status == "Active" || l.Status == "Pending Termination") && l.EndDate < today)
                .ToListAsync(ct);

            if (expiredLeases.Count == 0)
            {
                return 0;
            }

            var affectedPropertyIds = expiredLeases
                .Select(l => l.Application.PropertyId)
                .Distinct()
                .ToList();

            var stillRentedList = await context.LeaseContracts
                .AsNoTracking()
                .Where(l =>
                    affectedPropertyIds.Contains(l.Application.PropertyId)
                    && (l.Status == "Active" || l.Status == "Pending Termination")
                    && l.EndDate >= today)
                .Select(l => l.Application.PropertyId)
                .Distinct()
                .ToListAsync(ct);

            var stillRentedPropertyIds = stillRentedList.ToHashSet();

            var ownsTransaction = context.Database.CurrentTransaction == null;
            await using var tx = ownsTransaction ? await context.Database.BeginTransactionAsync(ct) : null;

            foreach (var lease in expiredLeases)
            {
                lease.Status = "Expired";

                var property = lease.Application.Property;
                if (property.Status == "Rented" && !stillRentedPropertyIds.Contains(property.PropertyId))
                {
                    property.Status = "Available";
                }
            }

            await context.SaveChangesAsync(ct);

            if (tx != null)
            {
                await tx.CommitAsync(ct);
            }

            return expiredLeases.Count;
        }
    }
}
