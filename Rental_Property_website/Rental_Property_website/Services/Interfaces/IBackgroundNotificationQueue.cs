namespace Rental_Property_website.Services.Interfaces
{
    public sealed record BackgroundNotificationItem(string ToEmail, string Subject, string HtmlBody);

    public interface IBackgroundNotificationQueue
    {
        ValueTask EnqueueAsync(BackgroundNotificationItem item, CancellationToken ct = default);

        IAsyncEnumerable<BackgroundNotificationItem> ReadAllAsync(CancellationToken ct);
    }
}
