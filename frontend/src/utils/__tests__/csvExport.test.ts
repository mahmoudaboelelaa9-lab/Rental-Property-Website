import { describe, expect, it } from "vitest";
import { extractFilenameFromDisposition, sanitizeCsvCell } from "../csvExport";

describe("csvExport", () => {
  it("neutralizes spreadsheet formula-injection trigger prefixes", () => {
    expect(sanitizeCsvCell("=CMD('calc')")).toBe("'=CMD('calc')");
    expect(sanitizeCsvCell("+SUM(A1:A2)")).toBe("'+SUM(A1:A2)");
    expect(sanitizeCsvCell("-100")).toBe("'-100");
    expect(sanitizeCsvCell("@mention")).toBe("'@mention");
    expect(sanitizeCsvCell("\tTabValue")).toBe("'\tTabValue");
  });

  it("leaves safe values unchanged and handles nullish inputs", () => {
    expect(sanitizeCsvCell("Maadi District")).toBe("Maadi District");
    expect(sanitizeCsvCell(4200)).toBe("4200");
    expect(sanitizeCsvCell(null)).toBe("");
    expect(sanitizeCsvCell(undefined)).toBe("");
  });

  it("extracts RFC 5987 UTF-8 and quoted filenames from Content-Disposition", () => {
    expect(
      extractFilenameFromDisposition(`attachment; filename*=UTF-8''report%20m1.csv`, "fallback.csv")
    ).toBe("report m1.csv");
    expect(
      extractFilenameFromDisposition(`attachment; filename="summary.csv"`, "fallback.csv")
    ).toBe("summary.csv");
    expect(extractFilenameFromDisposition(undefined, "fallback.csv")).toBe("fallback.csv");
  });
});
