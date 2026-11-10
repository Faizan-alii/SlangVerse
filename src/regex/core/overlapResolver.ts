/**
 * Overlap resolution, separate from matching so Phase 06 can choose its own policy over the raw matches.
 *
 *   all              every raw match
 *   maximal          (default) drop a match whose token range lies fully inside a LONGER match;
 *                    keep matches that only partly overlap, and independent ones
 *   non-overlapping  greedy leftmost-longest: keep a match only if it does not overlap one already kept
 *
 * Works on the normalised-offset ranges (every match has them). Input is not modified.
 */
import type { OverlapPolicy, RegexMatch } from "../types.ts";
import { comparePosition } from "./matchCollector.ts";

export function resolveOverlaps(matches: readonly RegexMatch[], policy: OverlapPolicy = "maximal"): RegexMatch[] {
  const sorted = [...matches].sort(comparePosition); // start asc, longer first
  if (policy === "all") return sorted;

  const kept: RegexMatch[] = [];
  if (policy === "non-overlapping") {
    let lastEnd = -1;
    for (const m of sorted) {
      if (m.normalizedStart >= lastEnd) {
        kept.push(m);
        lastEnd = m.normalizedEnd;
      }
    }
    return kept;
  }

  // maximal: with start-ascending / end-descending order, a match is contained in an earlier one exactly when
  // the largest end seen so far reaches its end, unless that earlier match has the very same range.
  let maxEnd = -1;
  let maxEndStart = -1;
  for (const m of sorted) {
    const contained = m.normalizedEnd < maxEnd || (m.normalizedEnd === maxEnd && maxEndStart < m.normalizedStart);
    if (!contained) kept.push(m);
    if (m.normalizedEnd > maxEnd) {
      maxEnd = m.normalizedEnd;
      maxEndStart = m.normalizedStart;
    }
  }
  return kept;
}
