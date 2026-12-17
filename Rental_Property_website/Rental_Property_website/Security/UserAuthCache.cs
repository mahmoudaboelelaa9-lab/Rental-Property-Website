using Microsoft.Extensions.Caching.Memory;

namespace Rental_Property_website.Security;

public sealed record CachedUserAuthState(
    string AccountStatus,
    bool IsBanned,
    bool IsPermanentBan,
    DateTime? BanEndAt,
    string? BanReason);

public interface IUserAuthCache
{
    bool TryGet(int userId, out CachedUserAuthState? state);
    void Set(int userId, CachedUserAuthState state);
    void Evict(int userId);
}

public sealed class UserAuthCache : IUserAuthCache
{
    private static readonly TimeSpan CacheDuration = TimeSpan.FromSeconds(30);
    private readonly IMemoryCache _cache;

    public UserAuthCache(IMemoryCache cache)
    {
        _cache = cache;
    }

    private static string Key(int userId) => $"user_auth_state:{userId}";

    public bool TryGet(int userId, out CachedUserAuthState? state)
        => _cache.TryGetValue(Key(userId), out state);

    public void Set(int userId, CachedUserAuthState state)
    {
        _cache.Set(Key(userId), state, new MemoryCacheEntryOptions
        {
            AbsoluteExpirationRelativeToNow = CacheDuration
        });
    }

    public void Evict(int userId)
    {
        _cache.Remove(Key(userId));
    }
}
