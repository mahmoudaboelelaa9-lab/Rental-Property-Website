namespace Rental_Property_website.Services
{
    public static class AppClock
    {
        private static readonly TimeZoneInfo EgyptTimeZone = ResolveEgyptTimeZone();

        private static TimeZoneInfo ResolveEgyptTimeZone()
        {
            try
            {
                return TimeZoneInfo.FindSystemTimeZoneById("Egypt Standard Time");
            }
            catch (TimeZoneNotFoundException)
            {
            }
            catch (InvalidTimeZoneException)
            {
            }

            try
            {
                return TimeZoneInfo.FindSystemTimeZoneById("Africa/Cairo");
            }
            catch (TimeZoneNotFoundException)
            {
            }
            catch (InvalidTimeZoneException)
            {
            }

            return TimeZoneInfo.Local;
        }

        public static DateTime LocalNow
        {
            get { return TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, EgyptTimeZone); }
        }

        public static DateTime LocalNowSeconds
        {
            get { return TruncateToSeconds(LocalNow); }
        }

        public static DateOnly LocalToday
        {
            get { return DateOnly.FromDateTime(LocalNow); }
        }

        public static DateTime UtcNowSeconds
        {
            get { return TruncateToSeconds(DateTime.UtcNow, DateTimeKind.Utc); }
        }

        public static DateTime ToLocalTime(DateTime value)
        {
            DateTime converted;
            switch (value.Kind)
            {
                case DateTimeKind.Utc:
                    converted = TimeZoneInfo.ConvertTimeFromUtc(value, EgyptTimeZone);
                    break;
                case DateTimeKind.Local:
                    converted = TimeZoneInfo.ConvertTime(value, EgyptTimeZone);
                    break;
                default:
                    converted = value;
                    break;
            }

            return TruncateToSeconds(converted);
        }

        public static DateTime ToUtc(DateTime value)
        {
            DateTime utc;
            switch (value.Kind)
            {
                case DateTimeKind.Utc:
                    utc = value;
                    break;
                case DateTimeKind.Local:
                    utc = value.ToUniversalTime();
                    break;
                default:
                    utc = TimeZoneInfo.ConvertTimeToUtc(DateTime.SpecifyKind(value, DateTimeKind.Unspecified), EgyptTimeZone);
                    break;
            }

            return TruncateToSeconds(utc, DateTimeKind.Utc);
        }

        public static DateTime AsUtc(DateTime value)
        {
            return DateTime.SpecifyKind(value, DateTimeKind.Utc);
        }

        public static DateTime? AsUtc(DateTime? value)
        {
            if (!value.HasValue)
            {
                return null;
            }

            return DateTime.SpecifyKind(value.Value, DateTimeKind.Utc);
        }

        public static DateTime TruncateToSeconds(DateTime value)
        {
            return TruncateToSeconds(value, DateTimeKind.Unspecified);
        }

        public static DateTime TruncateToSeconds(DateTime value, DateTimeKind kind)
        {
            return new DateTime(value.Year, value.Month, value.Day, value.Hour, value.Minute, value.Second, kind);
        }
    }
}
