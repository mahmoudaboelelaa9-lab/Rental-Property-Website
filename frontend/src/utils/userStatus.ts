export interface UserBanFields {
  isBanned: boolean;
  isPermanentBan: boolean;
  banEndAt?: string | null;
}

export type DerivedUserStatus = "Active" | "Banned" | "Permanently Banned";

export function isUserCurrentlyBanned(user: UserBanFields, now: Date = new Date()): boolean {
  if (!user.isBanned) return false;
  if (user.isPermanentBan) return true;
  if (!user.banEndAt) return false;
  const endMs = Date.parse(user.banEndAt);
  return !Number.isNaN(endMs) && endMs > now.getTime();
}

export function getUserStatusLabel(
  user: UserBanFields,
  now: Date = new Date()
): DerivedUserStatus {
  if (!isUserCurrentlyBanned(user, now)) return "Active";
  return user.isPermanentBan ? "Permanently Banned" : "Banned";
}

export function getUserBanTooltip(user: UserBanFields, now: Date = new Date()): string | undefined {
  if (!isUserCurrentlyBanned(user, now)) return undefined;
  if (user.isPermanentBan) return "Permanent ban";
  if (!user.banEndAt) return undefined;
  const parsed = new Date(user.banEndAt);
  if (Number.isNaN(parsed.getTime())) return undefined;
  return `Banned until ${parsed.toLocaleString()}`;
}
