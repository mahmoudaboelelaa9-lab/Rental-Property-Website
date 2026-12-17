using Microsoft.Extensions.Caching.Memory;

namespace Rental_Property_website.Security;

public interface ITokenRevocationStore
{
    void Revoke(string jti, DateTimeOffset expiresAtUtc);
    bool IsRevoked(string jti);
}

public sealed class TokenRevocationStore : ITokenRevocationStore
{
    private readonly IMemoryCache _cache;

    public TokenRevocationStore(IMemoryCache cache)
    {
        _cache = cache;
    }

    private static string Key(string jti) => $"revoked_jti:{jti}";

    public void Revoke(string jti, DateTimeOffset expiresAtUtc)
    {
        if (string.IsNullOrWhiteSpace(jti))
            return;

        var nowUtc = DateTimeOffset.UtcNow;
        var expiration = expiresAtUtc > nowUtc
            ? expiresAtUtc
            : nowUtc.AddMinutes(1);

        _cache.Set(Key(jti.Trim()), true, new MemoryCacheEntryOptions
        {
            AbsoluteExpiration = expiration
        });
    }

    public bool IsRevoked(string jti)
    {
        if (string.IsNullOrWhiteSpace(jti))
            return false;

        return _cache.TryGetValue(Key(jti.Trim()), out _);
    }
}
