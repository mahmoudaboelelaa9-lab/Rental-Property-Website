using System.Globalization;
using System.Text;

namespace Rental_Property_website.Services;

/// <summary>
/// RFC 4180 CSV builder with UTF-8 BOM output and CSV formula-injection neutralization.
/// </summary>
public static class CsvExportHelper
{
    private static readonly char[] FormulaTriggerChars = ['=', '+', '-', '@', '\t', '\r'];

    public static string SanitizeCell(object? value)
    {
        if (value == null)
            return string.Empty;

        string raw = value switch
        {
            DateOnly d => d.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
            DateTime dt => dt.ToString("yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture),
            DateTimeOffset dto => dto.ToUniversalTime().ToString("yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture),
            decimal dec => dec.ToString("0.##", CultureInfo.InvariantCulture),
            double dbl => dbl.ToString("0.##", CultureInfo.InvariantCulture),
            float flt => flt.ToString("0.##", CultureInfo.InvariantCulture),
            IFormattable fmt => fmt.ToString(null, CultureInfo.InvariantCulture),
            _ => value.ToString() ?? string.Empty
        };

        if (raw.Length > 0 && Array.IndexOf(FormulaTriggerChars, raw[0]) >= 0)
        {
            // Keep clean negative numbers readable only when strictly numeric? No —
            // strict formula injection protection neutralizes any leading trigger char.
            return $"'{raw}";
        }

        return raw;
    }

    public static string EscapeRfc4180(string sanitized)
    {
        if (string.IsNullOrEmpty(sanitized))
            return string.Empty;

        if (sanitized.IndexOfAny([',', '"', '\r', '\n']) >= 0)
        {
            return $"\"{sanitized.Replace("\"", "\"\"")}\"";
        }

        return sanitized;
    }

    public static byte[] BuildCsvBytes<T>(
        IEnumerable<T> rows,
        IReadOnlyList<(string Header, Func<T, object?> Selector)> columns)
    {
        var sb = new StringBuilder();

        for (var i = 0; i < columns.Count; i++)
        {
            if (i > 0) sb.Append(',');
            sb.Append(EscapeRfc4180(SanitizeCell(columns[i].Header)));
        }
        sb.Append("\r\n");

        foreach (var row in rows)
        {
            for (var i = 0; i < columns.Count; i++)
            {
                if (i > 0) sb.Append(',');
                var val = columns[i].Selector(row);
                sb.Append(EscapeRfc4180(SanitizeCell(val)));
            }
            sb.Append("\r\n");
        }

        var preamble = Encoding.UTF8.GetPreamble();
        var body = Encoding.UTF8.GetBytes(sb.ToString());
        var result = new byte[preamble.Length + body.Length];
        Buffer.BlockCopy(preamble, 0, result, 0, preamble.Length);
        Buffer.BlockCopy(body, 0, result, preamble.Length, body.Length);
        return result;
    }

    public static string BuildSafeFileName(string baseName)
    {
        var safeBase = new string((baseName ?? "report")
            .Trim()
            .ToLowerInvariant()
            .Select(c => char.IsAsciiLetterOrDigit(c) || c == '-' || c == '_' ? c : '-')
            .ToArray())
            .Trim('-');

        if (string.IsNullOrWhiteSpace(safeBase))
            safeBase = "report";

        return $"{safeBase}_{DateTime.UtcNow:yyyyMMdd_HHmmss}.csv";
    }
}
