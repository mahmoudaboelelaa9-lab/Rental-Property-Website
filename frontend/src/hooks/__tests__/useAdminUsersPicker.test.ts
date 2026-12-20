import { describe, expect, it } from "vitest";
import {
  formatComplaintOptionLabel,
  getComplaintInvolvementType,
  parseUserPickerSearch,
} from "../useAdminUsersPicker";
import type { ComplaintItem } from "../../types/dtos/GovernanceDtos";

function makeComplaint(overrides: Partial<ComplaintItem> = {}): ComplaintItem {
  return {
    complaintId: 12,
    leaseId: 100,
    propertyId: 50,
    propertyAddress: "10 Nile St, Maadi",
    district: "Maadi",
    leaseStartDate: "2026-01-01",
    leaseEndDate: "2027-01-01",
    tenantId: 10,
    tenantName: "Mariam Ibrahim",
    tenantUserName: "mariam",
    landlordId: 20,
    landlordName: "Ahmed Ali",
    landlordUserName: "ahmed",
    filedBy: "Landlord",
    filedByName: "Ahmed Ali",
    againstName: "Mariam Ibrahim",
    againstRole: "Tenant",
    description: "Late rent issue",
    status: "Open",
    createdAt: "2026-12-01T10:00:00Z",
    penaltyCount: 0,
    ...overrides,
  };
}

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

describe("complaint involvement helpers", () => {
  it("uses server involvementType when present", () => {
    const c = makeComplaint({ involvementType: "Against" });
    expect(getComplaintInvolvementType(c, 999)).toBe("Against");

    const c2 = makeComplaint({ involvementType: "FiledBy" });
    expect(getComplaintInvolvementType(c2, 999)).toBe("FiledBy");
  });

  it("derives Against vs FiledBy from complaint participant IDs and returns null for uninvolved users", () => {
    const landlordFiled = makeComplaint({ filedBy: "Landlord", tenantId: 10, landlordId: 20 });
    expect(getComplaintInvolvementType(landlordFiled, 10)).toBe("Against");
    expect(getComplaintInvolvementType(landlordFiled, 20)).toBe("FiledBy");
    expect(getComplaintInvolvementType(landlordFiled, 30)).toBeNull();

    const tenantFiled = makeComplaint({ filedBy: "Tenant", tenantId: 10, landlordId: 20 });
    expect(getComplaintInvolvementType(tenantFiled, 20)).toBe("Against");
    expect(getComplaintInvolvementType(tenantFiled, 10)).toBe("FiledBy");
  });

  it("formats complaint dropdown option labels clearly and truncates long descriptions", () => {
    const againstComplaint = makeComplaint({
      complaintId: 12,
      description: "Late Rent Issue",
      status: "Open",
      filedBy: "Landlord",
    });
    expect(formatComplaintOptionLabel(againstComplaint, 10)).toBe(
      "#12 — Late Rent Issue (Open) — Against user"
    );

    const filedByComplaint = makeComplaint({
      complaintId: 18,
      description: "Water Leak",
      status: "In Progress",
      filedBy: "Tenant",
    });
    expect(formatComplaintOptionLabel(filedByComplaint, 10)).toBe(
      "#18 — Water Leak (In Progress) — Filed by user"
    );

    const longDesc = "A".repeat(70);
    const truncated = makeComplaint({
      complaintId: 25,
      description: longDesc,
      status: "Open",
      filedBy: "Landlord",
    });
    expect(formatComplaintOptionLabel(truncated, 10)).toBe(
      `#25 — ${"A".repeat(55)}... (Open) — Against user`
    );
  });
});
