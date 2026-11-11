/**
 * Random helpers. Selection and ordering use a Fisher–Yates shuffle over an injectable random source, so tests can
 * be exact. `Array.prototype.sort(() => Math.random() - 0.5)` is never used: it is biased and not a valid comparator.
 */

/** A random number in [0, 1). */
export type Random = () => number;

/** Random source for real use: crypto when the platform has it, otherwise Math.random. */
export function defaultRandom(): Random {
  const c = (globalThis as { crypto?: { getRandomValues?: (a: Uint32Array) => Uint32Array } }).crypto;
  if (c?.getRandomValues) {
    const buffer = new Uint32Array(1);
    return () => (c.getRandomValues!(buffer)[0]! >>> 0) / 4294967296;
  }
  return Math.random;
}

/** FNV-1a 32-bit hash of a string. */
export function hashString(text: string, seed = 0x811c9dc5): number {
  let hash = seed;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** Deterministic generator (mulberry32). The same seed always gives the same sequence. */
export function seededRandom(seed: number): Random {
  let state = seed | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A random integer in [0, max). */
export function randomInt(random: Random, max: number): number {
  return Math.min(max - 1, Math.floor(random() * max));
}

/** Fisher–Yates: returns a new, uniformly shuffled array. The input is not modified. */
export function shuffle<T>(items: readonly T[], random: Random): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = randomInt(random, i + 1);
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}

/** The indexes 0..count-1 in random order, produced one at a time (a lazy Fisher–Yates), so taking a few costs a few steps. */
export function* randomOrder(count: number, random: Random): Generator<number> {
  const items = Array.from({ length: count }, (_, i) => i);
  for (let remaining = count; remaining > 0; remaining--) {
    const j = randomInt(random, remaining);
    const picked = items[j]!;
    items[j] = items[remaining - 1]!;
    yield picked;
  }
}

/** A short unique id for sessions and history records. */
export function newId(random: Random = defaultRandom(), prefix = ""): string {
  const part = () => Math.floor(random() * 0xffffffff).toString(36).padStart(7, "0");
  return `${prefix}${Date.now().toString(36)}-${part()}${part()}`;
}
