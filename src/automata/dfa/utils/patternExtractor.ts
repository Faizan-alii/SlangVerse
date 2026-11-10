/**
 * Turns dictionary entries into token patterns.
 *
 * Every pattern is normalised with the Phase 03 function `normalizeDictionaryTerm`, the same rules that
 * normalise user sentences, so a dictionary pattern and the same words typed by a user give identical tokens.
 *
 * Sources: the entry's `term`, its `alternativeSpellings` and its `abbreviations`. These are explicit dictionary
 * fields. Synonyms and `standsFor` are NOT patterns: a synonym is a different expression, and an expansion
 * ("for real") is plain English, not the slang itself. No spelling variants are generated.
 */
import { normalizeDictionaryTerm } from "../../../preprocessing/core/textTokenizer.ts";
import type { BuildOptions, DfaDictionaryEntry, PatternKind, PatternSpec, SkippedPattern } from "../types.ts";

export interface ExtractionResult {
  patterns: PatternSpec[];
  skipped: SkippedPattern[];
}

export function extractPatterns(entries: readonly DfaDictionaryEntry[], options: BuildOptions = {}): ExtractionResult {
  const useAlternatives = options.includeAlternativeSpellings ?? true;
  const useAbbreviations = options.includeAbbreviations ?? true;
  const patterns: PatternSpec[] = [];
  const skipped: SkippedPattern[] = [];

  for (const entry of entries) {
    const sources: Array<[PatternKind, string]> = [["term", entry.term]];
    if (useAlternatives) for (const text of entry.alternativeSpellings) sources.push(["alternative-spelling", text]);
    if (useAbbreviations) for (const text of entry.abbreviations) sources.push(["abbreviation", text]);

    // An entry whose term and alternative normalise to the same tokens registers that sequence once.
    const seen = new Set<string>();
    for (const [kind, text] of sources) {
      const tokens = normalizeDictionaryTerm(text);
      if (tokens.length === 0) {
        // e.g. an emoji spelling such as "🧵": emoji are not tokens in Phase 03, so there is nothing to match.
        skipped.push({ entryId: entry.id, text, kind, reason: "contains no word tokens after normalisation" });
        continue;
      }
      const key = tokens.join("\u0000");
      if (seen.has(key)) continue;
      seen.add(key);
      patterns.push({ entryId: entry.id, kind, text, tokens });
    }
  }
  return { patterns, skipped };
}
