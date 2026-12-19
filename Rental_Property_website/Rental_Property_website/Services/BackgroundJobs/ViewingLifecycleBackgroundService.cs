using Rental_Property_website.Data;

namespace Rental_Property_website.Services.BackgroundJobs
{
    public sealed class ViewingLifecycleBackgroundService : BackgroundService
    {
        private static readonly TimeSpan Interval = TimeSpan.FromMinutes(1);

        private readonly IServiceScopeFactory _scopeFactory;
        private readonly ILogger<ViewingLifecycleBackgroundService> _logger;

        public ViewingLifecycleBackgroundService(
            IServiceScopeFactory scopeFactory,
            ILogger<ViewingLifecycleBackgroundService> logger)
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
                var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
                var updated = await ViewingLifecycleHelper.SyncElapsedViewingsAsync(db, ct);

                if (updated > 0)
                {
                    _logger.LogInformation("Auto-transitioned {Count} elapsed property viewing(s).", updated);
                }
            }
            catch (OperationCanceledException) when (ct.IsCancellationRequested)
            {
                // Graceful shutdown
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Failed to sync elapsed property viewings.");
            }
        }
    }
}
