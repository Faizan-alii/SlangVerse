/**
 * Match identity. Two recognitions are the same occurrence when they cover the same tokens, the same original
 * characters and the same normalised pattern. The slang word alone is never the identity: `bro` can occur twice.
 */
export interface IdentityParts {
  normalizedPattern: string;
  startTokenIndex: number;
  endTokenIndex: number;
  originalStart: number;
  originalEnd: number;
}

/** A stable string id, e.g. "0:3:t0-0:bro". Equal for the same occurrence whichever engine reported it. */
export function matchIdentity(parts: IdentityParts): string {
  return `${parts.originalStart}:${parts.originalEnd}:t${parts.startTokenIndex}-${parts.endTokenIndex}:${parts.normalizedPattern}`;
}

export function tokenLength(parts: Pick<IdentityParts, "startTokenIndex" | "endTokenIndex">): number {
  return parts.endTokenIndex - parts.startTokenIndex + 1;
}

export function sameSet(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;
  const set = new Set(a);
  return b.every((x) => set.has(x));
}
