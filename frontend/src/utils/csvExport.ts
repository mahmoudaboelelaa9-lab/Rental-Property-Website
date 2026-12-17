const FORMULA_TRIGGER_CHARS = new Set(["=", "+", "-", "@", "\t", "\r"]);

export interface CsvColumn<T> {
  header: string;
  accessor: (row: T) => string | number | boolean | null | undefined;
}

export function sanitizeCsvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (str.length > 0 && FORMULA_TRIGGER_CHARS.has(str[0])) {
    return `'${str}`;
  }
  return str;
}

function escapeRfc4180(cell: string): string {
  if (/[",\r\n]/.test(cell)) {
    return `"${cell.replace(/"/g, '""')}"`;
  }
  return cell;
}

export function extractFilenameFromDisposition(
  contentDisposition?: string | null,
  fallback = "report.csv"
): string {
  if (!contentDisposition) return fallback;
  const utf8Match = /filename\*=UTF-8''([^;]+)/i.exec(contentDisposition);
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1].replace(/["']/g, "").trim());
    } catch {
      return utf8Match[1].replace(/["']/g, "").trim();
    }
  }
  const plainMatch = /filename=([^;]+)/i.exec(contentDisposition);
  if (plainMatch?.[1]) {
    return plainMatch[1].replace(/["']/g, "").trim();
  }
  return fallback;
}

export function downloadBlobAsFile(
  blob: Blob,
  fallbackFileName: string,
  contentDisposition?: string | null
): void {
  const filename = extractFilenameFromDisposition(contentDisposition, fallbackFileName);
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportRowsToCsv<T>(
  rows: readonly T[],
  columns: readonly CsvColumn<T>[],
  fileName: string
): void {
  const headerLine = columns.map((c) => escapeRfc4180(sanitizeCsvCell(c.header))).join(",");
  const dataLines = rows.map((row) =>
    columns.map((c) => escapeRfc4180(sanitizeCsvCell(c.accessor(row)))).join(",")
  );
  const csvContent = `\uFEFF${[headerLine, ...dataLines].join("\r\n")}\r\n`;
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  downloadBlobAsFile(blob, fileName.endsWith(".csv") ? fileName : `${fileName}.csv`);
}
