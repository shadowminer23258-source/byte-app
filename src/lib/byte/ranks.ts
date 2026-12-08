export const OWNER_HANDLE = "shadowminer.bsky.social";

export type StaffRole = "head" | "mod";
export type ModRank = "owner" | "head" | "mod" | "user";

export function normalizeHandle(value: string) {
  return value.replace(/^@/, "").trim().toLowerCase();
}

export function rankOf(handle: string, roles: Record<string, StaffRole> | undefined): ModRank {
  const key = normalizeHandle(handle);
  if (!key) return "user";
  if (key === OWNER_HANDLE) return "owner";
  return roles?.[key] ?? "user";
}

export function canModerate(actor: ModRank, target: ModRank) {
  if (actor === "user" || target === "owner") return false;
  if (actor === "owner") return true;
  if (actor === "head") return target === "mod" || target === "user";
  return target === "user";
}

export function canAssign(actor: ModRank, target: ModRank, next: "head" | "mod" | "user") {
  if (target === "owner") return false;
  if (actor === "owner") return true;
  if (actor !== "head") return false;
  if (target === "head") return false;
  return next === "mod" || next === "user";
}

export function onboardStorageKey(handle: string) {
  return `byte_onboarded_${normalizeHandle(handle) || "guest"}`;
}

export function hasOnboarded(handle: string) {
  const key = normalizeHandle(handle) || "guest";
  if (key === OWNER_HANDLE) return true;
  if (typeof localStorage === "undefined") return false;
  return localStorage.getItem(onboardStorageKey(key)) === "1";
}

export function markOnboarded(handle: string) {
  const key = normalizeHandle(handle) || "guest";
  localStorage.setItem(onboardStorageKey(key), "1");
}
