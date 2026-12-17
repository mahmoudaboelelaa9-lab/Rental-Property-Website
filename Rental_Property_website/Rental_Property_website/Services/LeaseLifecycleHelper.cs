using Microsoft.EntityFrameworkCore;
using Rental_Property_website.Data;

namespace Rental_Property_website.Services
{
    public static class LeaseLifecycleHelper
    {
        public static async Task SyncExpiredLeasesAsync(AppDbContext context)
        {
            var today = AppClock.LocalToday;

            var expiredLeases = await context.LeaseContracts
                .Include(l => l.Application)
                    .ThenInclude(a => a.Property)
                .Where(l => (l.Status == "Active" || l.Status == "Pending Termination") && l.EndDate < today)
                .ToListAsync();

            if (expiredLeases.Count == 0)
                return;

            var affectedPropertyIds = expiredLeases
                .Select(l => l.Application.PropertyId)
                .Distinct()
                .ToList();

            var stillRentedPropertyIds = (await context.LeaseContracts
                .Where(l =>
                    affectedPropertyIds.Contains(l.Application.PropertyId) &&
                    (l.Status == "Active" || l.Status == "Pending Termination") &&
                    l.EndDate >= today)
                .Select(l => l.Application.PropertyId)
                .Distinct()
                .ToListAsync())
                .ToHashSet();

            foreach (var lease in expiredLeases)
            {
                lease.Status = "Expired";

                var property = lease.Application.Property;
                if (property.Status == "Rented" && !stillRentedPropertyIds.Contains(property.PropertyId))
                {
                    property.Status = "Available";
                }
            }

            await context.SaveChangesAsync();
        }
    }
}