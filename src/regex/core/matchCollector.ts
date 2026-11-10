/**
 * Match collection: raw hits → `RegexMatch` records with entry ids and positions, ordered by position.
 */
import type { PreprocessingResult } from "../../preprocessing/types.ts";
import type { RegexMatch, RegexPattern } from "../types.ts";
import { mapNormalizedRange, type TokenIndex } from "./positionMapper.ts";
import type { RawHit } from "./regexExecutor.ts";

export interface CollectOutcome {
  matches: RegexMatch[];
  warnings: string[];
  /** Distinct pattern ids that matched at least once. */
  matchedPatternIds: Set<string>;
}

/** Order by position: start, then longer first, then pattern id (a total order, so the result is deterministic). */
export function comparePosition(a: RegexMatch, b: RegexMatch): number {
  if (a.normalizedStart !== b.normalizedStart) return a.normalizedStart - b.normalizedStart;
  if (a.normalizedEnd !== b.normalizedEnd) return b.normalizedEnd - a.normalizedEnd;
  return a.patternId < b.patternId ? -1 : a.patternId > b.patternId ? 1 : 0;
}

export function collectMatches(
  hits: readonly RawHit[],
  patterns: readonly RegexPattern[],
  byExpression: ReadonlyMap<string, number>,
  input: PreprocessingResult,
  tokenIndex: TokenIndex,
): CollectOutcome {
  const matches: RegexMatch[] = [];
  const warnings: string[] = [];
  const matchedPatternIds = new Set<string>();
  const seen = new Set<string>();
  let unmapped = 0;
  let unknown = 0;

  for (const hit of hits) {
    const patternIndex = byExpression.get(hit.expression);
    const pattern = patternIndex === undefined ? undefined : patterns[patternIndex];
    if (!pattern) {
      unknown++;
      continue;
    }
    const key = `${hit.start}:${pattern.patternId}`;
    if (seen.has(key)) continue; // the same pattern at the same place is one occurrence
    seen.add(key);

    const normalizedStart = hit.start;
    const normalizedEnd = hit.start + hit.expression.length;
    const mapped = mapNormalizedRange(input.tokenDetails, tokenIndex, normalizedStart, normalizedEnd);
    if (!mapped) {
      unmapped++;
      // Do not invent original positions: report the normalised range only.
      matches.push({
        matchedText: input.normalizedText.slice(normalizedStart, normalizedEnd),
        normalizedPattern: pattern.normalizedExpression,
        patternId: pattern.patternId,
        dictionaryEntryIds: [...pattern.dictionaryEntryIds],
        sources: pattern.sources.map((s) => ({ ...s })),
        normalizedStart,
        normalizedEnd,
        startTokenIndex: -1,
        endTokenIndex: -1,
      });
    } else {
      matches.push({
        matchedText: input.originalText.slice(mapped.originalStart, mapped.originalEnd),
        normalizedPattern: pattern.normalizedExpression,
        patternId: pattern.patternId,
        dictionaryEntryIds: [...pattern.dictionaryEntryIds],
        sources: pattern.sources.map((s) => ({ ...s })),
        normalizedStart,
        normalizedEnd,
        startTokenIndex: mapped.startTokenIndex,
        endTokenIndex: mapped.endTokenIndex,
        originalStart: mapped.originalStart,
        originalEnd: mapped.originalEnd,
      });
    }
    matchedPatternIds.add(pattern.patternId);
  }

  if (unmapped > 0) warnings.push(`${unmapped} match(es) could not be mapped to token positions; original offsets are unavailable for them.`);
  if (unknown > 0) warnings.push(`${unknown} hit(s) did not correspond to a registry pattern and were ignored.`);
  matches.sort(comparePosition);
  return { matches, warnings, matchedPatternIds };
}
