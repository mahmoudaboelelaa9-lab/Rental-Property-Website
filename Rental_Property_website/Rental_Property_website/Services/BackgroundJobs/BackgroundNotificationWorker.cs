using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Services.BackgroundJobs
{
    public sealed class BackgroundNotificationWorker : BackgroundService
    {
        private readonly IBackgroundNotificationQueue _queue;
        private readonly IServiceScopeFactory _scopeFactory;
        private readonly ILogger<BackgroundNotificationWorker> _logger;

        public BackgroundNotificationWorker(
            IBackgroundNotificationQueue queue,
            IServiceScopeFactory scopeFactory,
            ILogger<BackgroundNotificationWorker> logger)
        {
            _queue = queue;
            _scopeFactory = scopeFactory;
            _logger = logger;
        }

        protected override async Task ExecuteAsync(CancellationToken stoppingToken)
        {
            await foreach (var item in _queue.ReadAllAsync(stoppingToken))
            {
                try
                {
                    await using var scope = _scopeFactory.CreateAsyncScope();
                    var emailService = scope.ServiceProvider.GetRequiredService<IEmailService>();
                    await emailService.SendNotificationEmailAsync(item.ToEmail, item.Subject, item.HtmlBody, stoppingToken);
                }
                catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
                {
                    break;
                }
                catch (Exception ex)
                {
                    _logger.LogWarning(
                        ex,
                        "Failed to dispatch queued notification email to {Email} ({Subject}).",
                        item.ToEmail,
                        item.Subject);
                }
            }
        }
    }
}
