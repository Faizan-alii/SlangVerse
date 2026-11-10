/**
 * Match policy: from every pattern occurrence the automaton found, decide which to report.
 *
 * "all"      every occurrence, including ones inside longer matches.
 * "maximal"  (default) drop an occurrence only when it lies FULLY INSIDE another occurrence.
 *            Longer expressions win over the shorter expressions they contain:
 *              "main character energy" hides "main character" and "energy" in the same place.
 *            Occurrences that only partly overlap are both kept, because neither makes the other redundant:
 *              "no cap" and "cap bro" in "no cap bro".
 *
 * Because every occurrence ends at the token being read, two different occurrences never share both start and
 * end (the same token range is the same pattern, which is one state holding all entries for it).
 * Sorted by start (then longest first), an occurrence is contained exactly when its end is not beyond the
 * furthest end seen so far, so one pass is enough: O(Z log Z) for Z occurrences.
 */
import type { MatchPolicy, RawHit } from "../types.ts";

export function sortHits(hits: RawHit[]): RawHit[] {
  return hits.sort((a, b) => a.startTokenIndex - b.startTokenIndex || b.endTokenIndex - a.endTokenIndex);
}

export function applyMatchPolicy(hits: RawHit[], policy: MatchPolicy): RawHit[] {
  const sorted = sortHits([...hits]);
  if (policy === "all") return sorted;
  const kept: RawHit[] = [];
  let furthestEnd = -1;
  for (const hit of sorted) {
    if (hit.endTokenIndex <= furthestEnd) continue; // fully inside an earlier (longer or equal-start) occurrence
    kept.push(hit);
    furthestEnd = hit.endTokenIndex;
  }
  return kept;
}
