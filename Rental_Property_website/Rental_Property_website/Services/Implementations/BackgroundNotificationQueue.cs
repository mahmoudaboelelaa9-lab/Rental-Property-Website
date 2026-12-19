using System.Threading.Channels;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Services.Implementations
{
    public sealed class BackgroundNotificationQueue : IBackgroundNotificationQueue
    {
        private readonly Channel<BackgroundNotificationItem> _channel;

        public BackgroundNotificationQueue()
        {
            var options = new BoundedChannelOptions(256)
            {
                FullMode = BoundedChannelFullMode.DropOldest,
                SingleReader = true,
                SingleWriter = false
            };

            _channel = Channel.CreateBounded<BackgroundNotificationItem>(options);
        }

        public ValueTask EnqueueAsync(BackgroundNotificationItem item, CancellationToken ct = default)
        {
            return _channel.Writer.WriteAsync(item, ct);
        }

        public IAsyncEnumerable<BackgroundNotificationItem> ReadAllAsync(CancellationToken ct)
        {
            return _channel.Reader.ReadAllAsync(ct);
        }
    }
}
