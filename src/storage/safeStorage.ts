/**
 * Thin, failure-proof wrapper over localStorage. Storage can be missing (server render, tests), blocked (private
 * mode, policy), full (quota) or hold data written by an older version, so every call is wrapped and reports what
 * happened instead of throwing.
 */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** The browser's localStorage, or null when it is not available. Never throws. */
export function getBrowserStorage(): StorageLike | null {
  try {
    if (typeof window === "undefined" || !window.localStorage) return null;
    const probe = "__slangverse_probe__";
    window.localStorage.setItem(probe, "1");
    window.localStorage.removeItem(probe);
    return window.localStorage;
  } catch {
    return null;
  }
}

export type ReadResult = { kind: "missing" } | { kind: "ok"; value: unknown } | { kind: "corrupt"; raw: string } | { kind: "unavailable" };

export function readJson(storage: StorageLike | null, key: string): ReadResult {
  if (!storage) return { kind: "unavailable" };
  let raw: string | null;
  try {
    raw = storage.getItem(key);
  } catch {
    return { kind: "unavailable" };
  }
  if (raw === null) return { kind: "missing" };
  try {
    return { kind: "ok", value: JSON.parse(raw) as unknown };
  } catch {
    return { kind: "corrupt", raw };
  }
}

export type WriteResult = { ok: true } | { ok: false; reason: "unavailable" | "quota" | "error" };

export function writeJson(storage: StorageLike | null, key: string, value: unknown): WriteResult {
  if (!storage) return { ok: false, reason: "unavailable" };
  try {
    storage.setItem(key, JSON.stringify(value));
    return { ok: true };
  } catch (error) {
    const name = error instanceof Error ? error.name : "";
    return { ok: false, reason: name === "QuotaExceededError" || name === "NS_ERROR_DOM_QUOTA_REACHED" ? "quota" : "error" };
  }
}

export function removeKey(storage: StorageLike | null, key: string): void {
  try {
    storage?.removeItem(key);
  } catch {
    /* nothing to do: the key is either gone or storage is unavailable */
  }
}

export const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
