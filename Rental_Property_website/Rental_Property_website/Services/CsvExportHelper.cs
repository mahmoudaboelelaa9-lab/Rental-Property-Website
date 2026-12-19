using System.Globalization;
using System.Text;

namespace Rental_Property_website.Services
{
    /// <summary>
    /// RFC 4180 CSV builder with UTF-8 BOM output and CSV formula-injection neutralization.
    /// </summary>
    public static class CsvExportHelper
    {
        private static readonly char[] FormulaTriggerChars = new char[] { '=', '+', '-', '@', '\t', '\r' };
        private static readonly char[] Rfc4180SpecialChars = new char[] { ',', '"', '\r', '\n' };

        public static string SanitizeCell(object? value)
        {
            if (value == null)
            {
                return string.Empty;
            }

            string raw;
            if (value is DateOnly d)
            {
                raw = d.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
            }
            else if (value is DateTime dt)
            {
                raw = dt.ToString("yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture);
            }
            else if (value is DateTimeOffset dto)
            {
                raw = dto.ToUniversalTime().ToString("yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture);
            }
            else if (value is decimal dec)
            {
                raw = dec.ToString("0.##", CultureInfo.InvariantCulture);
            }
            else if (value is double dbl)
            {
                raw = dbl.ToString("0.##", CultureInfo.InvariantCulture);
            }
            else if (value is float flt)
            {
                raw = flt.ToString("0.##", CultureInfo.InvariantCulture);
            }
            else if (value is IFormattable fmt)
            {
                raw = fmt.ToString(null, CultureInfo.InvariantCulture);
            }
            else
            {
                raw = value.ToString() ?? string.Empty;
            }

            if (raw.Length > 0 && Array.IndexOf(FormulaTriggerChars, raw[0]) >= 0)
            {
                // Strict formula injection protection neutralizes any leading trigger char.
                return $"'{raw}";
            }

            return raw;
        }

        public static string EscapeRfc4180(string sanitized)
        {
            if (string.IsNullOrEmpty(sanitized))
            {
                return string.Empty;
            }

            if (sanitized.IndexOfAny(Rfc4180SpecialChars) >= 0)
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
                if (i > 0)
                {
                    sb.Append(',');
                }

                sb.Append(EscapeRfc4180(SanitizeCell(columns[i].Header)));
            }

            sb.Append("\r\n");

            foreach (var row in rows)
            {
                for (var i = 0; i < columns.Count; i++)
                {
                    if (i > 0)
                    {
                        sb.Append(',');
                    }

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
            var source = baseName ?? "report";
            var chars = source
                .Trim()
                .ToLowerInvariant()
                .Select(c => char.IsAsciiLetterOrDigit(c) || c == '-' || c == '_' ? c : '-')
                .ToArray();

            var safeBase = new string(chars).Trim('-');
            if (string.IsNullOrWhiteSpace(safeBase))
            {
                safeBase = "report";
            }

            return $"{safeBase}_{DateTime.UtcNow:yyyyMMdd_HHmmss}.csv";
        }
    }
}
