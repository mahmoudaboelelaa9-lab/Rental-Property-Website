import { describe, expect, it } from "vitest";
import { getUserBanTooltip, getUserStatusLabel, isUserCurrentlyBanned } from "../userStatus";

describe("userStatus helpers", () => {
  const now = new Date("2026-12-20T06:00:00Z");

  it("treats non-banned users as Active", () => {
    const user = { isBanned: false, isPermanentBan: false, banEndAt: null };
    expect(isUserCurrentlyBanned(user, now)).toBe(false);
    expect(getUserStatusLabel(user, now)).toBe("Active");
    expect(getUserBanTooltip(user, now)).toBeUndefined();
  });

  it("treats permanent bans as Permanently Banned", () => {
    const user = { isBanned: true, isPermanentBan: true, banEndAt: null };
    expect(isUserCurrentlyBanned(user, now)).toBe(true);
    expect(getUserStatusLabel(user, now)).toBe("Permanently Banned");
    expect(getUserBanTooltip(user, now)).toBe("Permanent ban");
  });

  it("treats active temporary bans as Banned with end-date tooltip", () => {
    const user = {
      isBanned: true,
      isPermanentBan: false,
      banEndAt: "2026-12-25T12:00:00Z",
    };
    expect(isUserCurrentlyBanned(user, now)).toBe(true);
    expect(getUserStatusLabel(user, now)).toBe("Banned");
    expect(getUserBanTooltip(user, now)).toContain("Banned until");
  });

  it("treats expired temporary bans as Active", () => {
    const user = {
      isBanned: true,
      isPermanentBan: false,
      banEndAt: "2026-12-19T12:00:00Z",
    };
    expect(isUserCurrentlyBanned(user, now)).toBe(false);
    expect(getUserStatusLabel(user, now)).toBe("Active");
    expect(getUserBanTooltip(user, now)).toBeUndefined();
  });

  it("treats non-permanent bans with missing banEndAt as Active", () => {
    const user = { isBanned: true, isPermanentBan: false, banEndAt: null };
    expect(isUserCurrentlyBanned(user, now)).toBe(false);
    expect(getUserStatusLabel(user, now)).toBe("Active");
    expect(getUserBanTooltip(user, now)).toBeUndefined();
  });
});
