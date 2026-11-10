/**
 * Pattern extraction: which dictionary texts become regular expressions.
 *
 * Sources are explicit dictionary fields: the entry's `term`, its `alternativeSpellings` and its `abbreviations`.
 * Synonyms and `standsFor` are not patterns (a synonym is a different expression; an expansion is plain English).
 * No spelling variants are invented. Malformed entries and texts are skipped with a reason, never thrown on.
 *
 * (The Phase 04 DFA has its own extractor with the same rules. The two engines deliberately share no code except the
 * Phase 03 normaliser, so neither can break the other.)
 */
import type { ExtractedPattern, PatternKind, RegexBuildOptions, RegexDictionaryEntry, SkippedPattern } from "../types.ts";
import { normalizePatternTokens } from "./patternNormalizer.ts";

export interface PatternExtraction {
  patterns: ExtractedPattern[];
  skipped: SkippedPattern[];
}

export function extractPatterns(entries: readonly RegexDictionaryEntry[], options: RegexBuildOptions = {}): PatternExtraction {
  const useAlternatives = options.includeAlternativeSpellings ?? true;
  const useAbbreviations = options.includeAbbreviations ?? true;
  const patterns: ExtractedPattern[] = [];
  const skipped: SkippedPattern[] = [];

  for (const entry of entries) {
    if (!entry || typeof entry.id !== "string" || entry.id.trim() === "") {
      skipped.push({ entryId: String(entry?.id ?? ""), kind: "term", text: String(entry?.term ?? ""), reason: "entry has no id" });
      continue;
    }
    const sources: Array<[PatternKind, unknown]> = [["term", entry.term]];
    if (useAlternatives && Array.isArray(entry.alternativeSpellings)) for (const t of entry.alternativeSpellings) sources.push(["alternative-spelling", t]);
    if (useAbbreviations && Array.isArray(entry.abbreviations)) for (const t of entry.abbreviations) sources.push(["abbreviation", t]);

    // An entry whose term and alternative normalise to the same tokens registers that expression once.
    const seen = new Set<string>();
    for (const [kind, raw] of sources) {
      if (typeof raw !== "string") {
        skipped.push({ entryId: entry.id, kind, text: String(raw), reason: "dictionary text is not a string" });
        continue;
      }
      const tokens = normalizePatternTokens(raw);
      if (tokens.length === 0) {
        // e.g. an emoji spelling such as "🧵": emoji are not tokens in Phase 03, so there is nothing to match.
        skipped.push({ entryId: entry.id, kind, text: raw, reason: "contains no word tokens after normalisation" });
        continue;
      }
      const key = tokens.join("\u0000");
      if (seen.has(key)) continue;
      seen.add(key);
      patterns.push({ entryId: entry.id, kind, text: raw, tokens });
    }
  }
  return { patterns, skipped };
}
