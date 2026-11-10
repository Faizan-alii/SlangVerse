/**
 * Shared helpers for Regex tests and benchmarks. Entries have the same shape the DFA tests use; nothing here is
 * ever mixed into the real dictionary.
 */
import type { RegexDictionaryEntry } from "../regex/types";

export { seededRandom, syntheticEntries, syntheticSentence } from "./dfaFixtures";

/** A minimal dictionary entry. */
export function entry(id: string, term: string, alt: string[] = [], abbreviations: string[] = []): RegexDictionaryEntry {
  return { id, term, alternativeSpellings: alt, abbreviations };
}
