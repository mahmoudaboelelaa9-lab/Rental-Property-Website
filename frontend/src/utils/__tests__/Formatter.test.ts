import { describe, expect, it } from "vitest";
import { formatCurrency, formatDate, formatDateTime } from "../Formatter";

describe("Formatter", () => {
  it("formats numeric amounts in EGP", () => {
    expect(formatCurrency(12500)).toContain("12,500");
    expect(formatCurrency(12500)).toContain("EGP");
  });

  it("handles zero and non-finite currency values safely", () => {
    expect(formatCurrency(0)).toContain("0");
    expect(formatCurrency(Number.NaN)).toBe("0 EGP");
  });

  it("formats valid ISO dates and rejects invalid placeholders cleanly", () => {
    expect(formatDate("2026-12-15")).not.toBe("");
    expect(formatDateTime("2026-12-15T10:30:00Z")).not.toBe("");
    expect(formatDate(null)).toBe("—");
    expect(formatDateTime(undefined)).toBe("—");
  });
});
