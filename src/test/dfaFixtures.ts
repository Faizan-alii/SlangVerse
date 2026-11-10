/**
 * Shared helpers for DFA tests and benchmarks. Nothing here is ever mixed into the real dictionary.
 */
import type { DfaDictionaryEntry, PatternSpec } from "../automata/dfa/types";

/** A minimal dictionary entry. */
export function entry(id: string, term: string, alt: string[] = [], abbreviations: string[] = []): DfaDictionaryEntry {
  return { id, term, alternativeSpellings: alt, abbreviations };
}

/** A pattern from a space-separated string, for hand-built automata. */
export function pattern(entryId: string, text: string): PatternSpec {
  return { entryId, kind: "term", text, tokens: text.split(" ") };
}

/** Deterministic pseudo-random numbers (mulberry32), so every failure is reproducible. */
export function seededRandom(seed: number): () => number {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * `count` synthetic dictionary entries with 1–3 token terms drawn from a vocabulary that scales with `count`,
 * so prefixes are shared and failure links are exercised. For benchmarks and tests only.
 */
export function syntheticEntries(count: number, seed = 42): DfaDictionaryEntry[] {
  const rand = seededRandom(seed);
  const vocabulary = Math.max(8, Math.ceil(Math.sqrt(count) * 3));
  const word = (n: number) => `w${n.toString(36)}`;
  const entries: DfaDictionaryEntry[] = [];
  for (let i = 0; i < count; i++) {
    const length = 1 + Math.floor(rand() * 3);
    const tokens = Array.from({ length }, () => word(Math.floor(rand() * vocabulary)));
    entries.push(entry(`syn-${i}`, tokens.join(" ")));
  }
  return entries;
}

/** A synthetic sentence of `length` tokens drawn from the same vocabulary, with some unknown tokens mixed in. */
export function syntheticSentence(count: number, length: number, seed = 7): string[] {
  const rand = seededRandom(seed);
  const vocabulary = Math.max(8, Math.ceil(Math.sqrt(count) * 3));
  return Array.from({ length }, () => (rand() < 0.1 ? `unknown${Math.floor(rand() * 50)}` : `w${Math.floor(rand() * vocabulary).toString(36)}`));
}
