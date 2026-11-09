import type { TranslationSample } from "../types/slang";

/** Normalises text so "No cap, that outfit is fire!" and "no cap that outfit is fire" compare equal. */
export function normalizePhrase(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s']/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Phase 01 only: finds a hand-written sample whose input matches the user's text.
 * This is a lookup, not translation. It is replaced by the DFA/regex engine later.
 */
export function findSample(samples: TranslationSample[], text: string): TranslationSample | undefined {
  const target = normalizePhrase(text);
  if (!target) return undefined;
  return samples.find((sample) => normalizePhrase(sample.input) === target);
}
