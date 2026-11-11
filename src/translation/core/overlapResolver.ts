/**
 * Translation-safe overlap resolution. Only the translation layer applies a policy; the engines' raw results are
 * never filtered, and this module never changes its input.
 *
 * A sentence cannot be rewritten twice in the same place, so the chosen spans must not overlap.
 *
 *   longest-first (default)  Take candidates by token count, longest first. Ties: earlier start, then confirmed by both
 *                            engines, then pattern text. A candidate is dropped if it overlaps one already taken.
 *                            So a match inside a longer one is dropped ("contained"), a partial overlap loses to the
 *                            longer match ("overlaps"), and independent matches are all kept.
 *   leftmost-longest         Scan left to right; at each start take the longest match, skip anything that overlaps.
 *
 * Example: `main`, `main character`, `main character energy` in "Main Character Energy" → only
 * `main character energy` is selected; the other two are reported as suppressed.
 */
import type { OverlapPolicyName, ReconciledMatch, SuppressedMatch } from "../types.ts";
import { tokenLength } from "../utils/matchIdentity.ts";

export interface OverlapResolution {
  selected: ReconciledMatch[];
  suppressed: SuppressedMatch[];
}

const overlaps = (a: ReconciledMatch, b: ReconciledMatch) => a.originalStart < b.originalEnd && b.originalStart < a.originalEnd;
const contains = (outer: ReconciledMatch, inner: ReconciledMatch) => outer.originalStart <= inner.originalStart && inner.originalEnd <= outer.originalEnd;

function priority(a: ReconciledMatch, b: ReconciledMatch): number {
  const byLength = tokenLength(b) - tokenLength(a);
  if (byLength !== 0) return byLength;
  if (a.originalStart !== b.originalStart) return a.originalStart - b.originalStart;
  const rank = (m: ReconciledMatch) => (m.recognitionSource === "BOTH" ? 0 : 1);
  if (rank(a) !== rank(b)) return rank(a) - rank(b);
  return a.normalizedPattern < b.normalizedPattern ? -1 : a.normalizedPattern > b.normalizedPattern ? 1 : 0;
}

function leftmostLongest(a: ReconciledMatch, b: ReconciledMatch): number {
  if (a.originalStart !== b.originalStart) return a.originalStart - b.originalStart;
  return priority(a, b);
}

export function resolveTranslationOverlaps(matches: readonly ReconciledMatch[], policy: OverlapPolicyName = "longest-first"): OverlapResolution {
  const order = policy === "leftmost-longest" ? leftmostLongest : priority;
  const candidates = [...matches].sort(order);
  const selected: ReconciledMatch[] = [];
  const suppressed: SuppressedMatch[] = [];

  for (const candidate of candidates) {
    const blocker = selected.find((chosen) => overlaps(chosen, candidate));
    if (blocker) {
      suppressed.push({ match: candidate, reason: contains(blocker, candidate) ? "contained" : "overlaps", winnerMatchId: blocker.matchId });
    } else {
      selected.push(candidate);
    }
  }
  selected.sort((a, b) => a.originalStart - b.originalStart);
  suppressed.sort((a, b) => a.match.originalStart - b.match.originalStart || b.match.originalEnd - a.match.originalEnd);
  return { selected, suppressed };
}
