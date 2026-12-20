using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Rental_Property_website.Data;
using Rental_Property_website.Models;
using Rental_Property_website.Security;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Services.BackgroundJobs
{
    /// <summary>
    /// Periodic lifecycle worker handling lease expiry, monthly rent invoice generation,
    /// past-due invoice overdue transitions, and expired ban refreshes via scoped DI lifetimes.
    /// </summary>
    public sealed class LeaseLifecycleBackgroundService : BackgroundService
    {
        private static readonly TimeSpan InitialDelay = TimeSpan.FromSeconds(10);
        private static readonly TimeSpan Interval = TimeSpan.FromHours(1);

        private readonly IServiceScopeFactory _scopeFactory;
        private readonly ILogger<LeaseLifecycleBackgroundService> _logger;

        public LeaseLifecycleBackgroundService(
            IServiceScopeFactory scopeFactory,
            ILogger<LeaseLifecycleBackgroundService> logger)
        {
            _scopeFactory = scopeFactory;
            _logger = logger;
        }

        protected override async Task ExecuteAsync(CancellationToken stoppingToken)
        {
            try
            {
                await Task.Delay(InitialDelay, stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                return;
            }

            await RunLifecycleTickSafeAsync(stoppingToken);

            using var timer = new PeriodicTimer(Interval);
            while (await timer.WaitForNextTickAsync(stoppingToken))
            {
                await RunLifecycleTickSafeAsync(stoppingToken);
            }
        }

        private async Task RunLifecycleTickSafeAsync(CancellationToken ct)
        {
            try
            {
                await using var scope = _scopeFactory.CreateAsyncScope();
                var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
                var userAuthCache = scope.ServiceProvider.GetRequiredService<IUserAuthCache>();

                var expiredLeases = await LeaseLifecycleHelper.SyncExpiredLeasesAsync(db, ct);
                var generatedInvoices = await GenerateDueMonthlyRentInvoicesAsync(db, ct);
                var overdueInvoices = await MarkPastDueInvoicesOverdueAsync(db, ct);
                var unbannedUsers = await RefreshExpiredBansAsync(scope.ServiceProvider, db, userAuthCache, ct);

                if (expiredLeases > 0 || generatedInvoices > 0 || overdueInvoices > 0 || unbannedUsers > 0)
                {
                    _logger.LogInformation(
                        "LeaseLifecycleBackgroundService cycle completed: {ExpiredLeases} expired lease(s), {GeneratedInvoices} monthly rent invoice(s), {OverdueInvoices} overdue invoice(s), {UnbannedUsers} expired ban(s).",
                        expiredLeases,
                        generatedInvoices,
                        overdueInvoices,
                        unbannedUsers);
                }
            }
            catch (OperationCanceledException) when (ct.IsCancellationRequested)
            {
                // Graceful host shutdown
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "LeaseLifecycleBackgroundService tick failed; will retry on next scheduled interval.");
            }
        }

        private async Task<int> GenerateDueMonthlyRentInvoicesAsync(AppDbContext db, CancellationToken ct)
        {
            var today = AppClock.LocalToday;
            var daysInCurrentMonth = DateTime.DaysInMonth(today.Year, today.Month);
            var monthStart = new DateOnly(today.Year, today.Month, 1);
            var nextMonthStart = monthStart.AddMonths(1);

            var candidateLeases = await db.LeaseContracts
                .AsNoTracking()
                .Where(l => l.Status == "Active" && l.StartDate <= today && l.EndDate >= today)
                .Select(l => new
                {
                    l.LeaseId,
                    l.StartDate,
                    l.EndDate,
                    Rent = l.Application.MonthlyRent ?? l.Application.Property.Price
                })
                .ToListAsync(ct);

            if (candidateLeases.Count == 0)
            {
                return 0;
            }

            var candidateLeaseIds = candidateLeases.Select(l => l.LeaseId).ToList();
            var billedLeaseIdsList = await db.Invoices
                .AsNoTracking()
                .Where(i =>
                    candidateLeaseIds.Contains(i.LeaseId)
                    && i.Type == "Monthly Rent"
                    && i.Status != "Cancelled"
                    && ((i.IssueDate >= monthStart && i.IssueDate < nextMonthStart)
                        || (i.DueDate >= monthStart && i.DueDate < nextMonthStart)))
                .Select(i => i.LeaseId)
                .Distinct()
                .ToListAsync(ct);

            var leasesAlreadyBilledThisMonth = billedLeaseIdsList.ToHashSet();

            var createdCount = 0;
            var invoicesToAdd = new List<Invoice>();

            foreach (var lease in candidateLeases)
            {
                if (leasesAlreadyBilledThisMonth.Contains(lease.LeaseId))
                {
                    continue;
                }

                var billingDay = Math.Min(lease.StartDate.Day, daysInCurrentMonth);
                if (today.Day < billingDay)
                {
                    continue;
                }

                if (lease.Rent <= 0m)
                {
                    continue;
                }

                var defaultDueDate = today.AddDays(7);
                var effectiveDueDate = defaultDueDate;
                if (effectiveDueDate > lease.EndDate)
                {
                    effectiveDueDate = lease.EndDate;
                }

                if (effectiveDueDate < today)
                {
                    effectiveDueDate = today;
                }

                invoicesToAdd.Add(new Invoice
                {
                    LeaseId = lease.LeaseId,
                    IssueDate = today,
                    DueDate = effectiveDueDate,
                    AmountToPay = lease.Rent,
                    OriginalAmount = lease.Rent,
                    AdjustmentTotal = 0m,
                    Type = "Monthly Rent",
                    Status = "Unpaid"
                });
            }

            if (invoicesToAdd.Count == 0)
            {
                return 0;
            }

            await using var tx = await db.Database.BeginTransactionAsync(ct);
            db.Invoices.AddRange(invoicesToAdd);
            createdCount = invoicesToAdd.Count;
            await db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);

            return createdCount;
        }

        private static async Task<int> MarkPastDueInvoicesOverdueAsync(AppDbContext db, CancellationToken ct)
        {
            var today = AppClock.LocalToday;

            var pastDueInvoices = await db.Invoices
                .Where(i =>
                    (i.Status == "Unpaid" || i.Status == "Partially Paid")
                    && i.DueDate < today)
                .ToListAsync(ct);

            if (pastDueInvoices.Count == 0)
            {
                return 0;
            }

            foreach (var invoice in pastDueInvoices)
            {
                invoice.Status = "Overdue";
            }

            await db.SaveChangesAsync(ct);
            return pastDueInvoices.Count;
        }

        private async Task<int> RefreshExpiredBansAsync(
            IServiceProvider serviceProvider,
            AppDbContext db,
            IUserAuthCache userAuthCache,
            CancellationToken ct)
        {
            var now = DateTime.UtcNow;
            var candidateUserIds = await db.Users
                .AsNoTracking()
                .Where(u => u.IsBanned && !u.IsPermanentBan && (u.BanEndAt == null || u.BanEndAt <= now))
                .Select(u => u.UserId)
                .ToListAsync(ct);

            try
            {
                await db.Database.ExecuteSqlRawAsync("EXEC [dbo].[sp_Refresh_Expired_Bans] @Silent = 1", ct);

                foreach (var uid in candidateUserIds)
                {
                    userAuthCache.Evict(uid);
                }

                return candidateUserIds.Count;
            }
            catch (SqlException ex) when (ex.Number == 2812)
            {
                _logger.LogWarning(
                    "Stored procedure dbo.sp_Refresh_Expired_Bans not found (SQL error {SqlNumber}). Falling back to BanService.",
                    ex.Number);
                var banService = serviceProvider.GetRequiredService<IBanService>();
                return await banService.SyncExpiredBansAsync(ct);
            }
        }
    }
}
