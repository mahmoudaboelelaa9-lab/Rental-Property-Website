using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Services.BackgroundJobs
{
    public sealed class BanExpiryBackgroundService : BackgroundService
    {
        private static readonly TimeSpan Interval = TimeSpan.FromMinutes(5);

        private readonly IServiceScopeFactory _scopeFactory;
        private readonly ILogger<BanExpiryBackgroundService> _logger;

        public BanExpiryBackgroundService(
            IServiceScopeFactory scopeFactory,
            ILogger<BanExpiryBackgroundService> logger)
        {
            _scopeFactory = scopeFactory;
            _logger = logger;
        }

        protected override async Task ExecuteAsync(CancellationToken stoppingToken)
        {
            await RunSyncSafeAsync(stoppingToken);

            using var timer = new PeriodicTimer(Interval);
            while (await timer.WaitForNextTickAsync(stoppingToken))
            {
                await RunSyncSafeAsync(stoppingToken);
            }
        }

        private async Task RunSyncSafeAsync(CancellationToken ct)
        {
            try
            {
                await using var scope = _scopeFactory.CreateAsyncScope();
                var banService = scope.ServiceProvider.GetRequiredService<IBanService>();
                var expiredCount = await banService.SyncExpiredBansAsync(ct);

                if (expiredCount > 0)
                {
                    _logger.LogInformation("Automatically unbanned {Count} user(s) whose temporary ban expired.", expiredCount);
                }
            }
            catch (OperationCanceledException) when (ct.IsCancellationRequested)
            {
                // Graceful shutdown
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Failed to sync expired temporary bans.");
            }
        }
    }
}
