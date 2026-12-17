namespace Rental_Property_website.Services;

public static class AppClock
{
    private static readonly TimeZoneInfo EgyptTimeZone = ResolveEgyptTimeZone();

    private static TimeZoneInfo ResolveEgyptTimeZone()
    {
        try
        {
            return TimeZoneInfo.FindSystemTimeZoneById("Egypt Standard Time");
        }
        catch (TimeZoneNotFoundException) { }
        catch (InvalidTimeZoneException) { }

        try
        {
            return TimeZoneInfo.FindSystemTimeZoneById("Africa/Cairo");
        }
        catch (TimeZoneNotFoundException) { }
        catch (InvalidTimeZoneException) { }

        return TimeZoneInfo.Local;
    }

    public static DateTime LocalNow => TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, EgyptTimeZone);

    public static DateTime LocalNowSeconds => TruncateToSeconds(LocalNow);

    public static DateOnly LocalToday => DateOnly.FromDateTime(LocalNow);

    public static DateTime ToLocalTime(DateTime value)
    {
        var converted = value.Kind switch
        {
            DateTimeKind.Utc => TimeZoneInfo.ConvertTimeFromUtc(value, EgyptTimeZone),
            DateTimeKind.Local => TimeZoneInfo.ConvertTime(value, EgyptTimeZone),
            _ => value
        };
        return TruncateToSeconds(converted);
    }

    public static DateTime TruncateToSeconds(DateTime value)
        => new(value.Year, value.Month, value.Day, value.Hour, value.Minute, value.Second, DateTimeKind.Unspecified);
}
