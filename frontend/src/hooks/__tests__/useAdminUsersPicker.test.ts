import { describe, expect, it } from "vitest";
import { parseUserPickerSearch } from "../useAdminUsersPicker";

describe("parseUserPickerSearch", () => {
  it("returns empty filters for blank or whitespace-only input", () => {
    expect(parseUserPickerSearch("")).toEqual({ role: undefined, search: undefined });
    expect(parseUserPickerSearch("   \t  ")).toEqual({ role: undefined, search: undefined });
  });

  it("extracts tenant or landlord role keyword case-insensitively", () => {
    expect(parseUserPickerSearch("tenant")).toEqual({ role: "Tenant", search: undefined });
    expect(parseUserPickerSearch("LANDLORD")).toEqual({ role: "Landlord", search: undefined });
  });

  it("extracts role keyword combined with multi-word search query", () => {
    expect(parseUserPickerSearch("  tenant   mariam  ibrahim ")).toEqual({
      role: "Tenant",
      search: "mariam ibrahim",
    });
    expect(parseUserPickerSearch("ahmed landlord ali")).toEqual({
      role: "Landlord",
      search: "ahmed ali",
    });
  });

  it("keeps plain full-name and username queries without a role token", () => {
    expect(parseUserPickerSearch("  Mariam   Ibrahim  ")).toEqual({
      role: undefined,
      search: "Mariam Ibrahim",
    });
    expect(parseUserPickerSearch("tenant_omar_01")).toEqual({
      role: undefined,
      search: "tenant_omar_01",
    });
  });

  it("only consumes the first role keyword and preserves subsequent tokens", () => {
    expect(parseUserPickerSearch("tenant landlord")).toEqual({
      role: "Tenant",
      search: "landlord",
    });
  });
});
