import type { SlangCategory, SlangEntry } from "../types/slang";
import type { TranslationSample } from "../types/slang";

export type CategoryFilter = SlangCategory | "All";

/** Case-insensitive search over term, meaning and example, plus an optional category. */
export function filterSlang(entries: SlangEntry[], query: string, category: CategoryFilter): SlangEntry[] {
  const q = query.trim().toLowerCase();
  return entries.filter((entry) => {
    if (category !== "All" && entry.category !== category) return false;
    if (!q) return true;
    return (
      entry.term.toLowerCase().includes(q) ||
      entry.meaning.toLowerCase().includes(q) ||
      entry.example.toLowerCase().includes(q)
    );
  });
}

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
