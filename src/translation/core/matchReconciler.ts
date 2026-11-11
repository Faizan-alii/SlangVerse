/**
 * Match reconciliation: merges the two engines' occurrences into one list.
 *
 * Identity is the token range, the original character range and the normalised pattern (see matchIdentity.ts), so
 * a repeated word is several occurrences, and the same occurrence reported by both engines is ONE match.
 *
 *   BOTH        both engines reported this occurrence
 *   DFA_ONLY    only the DFA did
 *   REGEX_ONLY  only the Regex engine did
 *
 * If both engines report an occurrence but with different entry ids, the union is kept and the difference is reported.
 * "Only" matches are reported as disagreements only when both engines ran successfully; if one engine failed, its
 * absence is already reported as a failure and is not repeated per match.
 */
import type { EngineRun, ReconciledMatch, RecognitionOutcome, RecognizedSpan } from "../types.ts";
import { matchIdentity, sameSet } from "../utils/matchIdentity.ts";

export interface Reconciliation {
  matches: ReconciledMatch[];
  warnings: string[];
  agreement: { both: number; dfaOnly: number; regexOnly: number };
}

interface Slot {
  dfa?: RecognizedSpan;
  regex?: RecognizedSpan;
}

function addAll(slots: Map<string, Slot>, run: EngineRun, key: "dfa" | "regex") {
  for (const span of run.spans) {
    const id = matchIdentity(span);
    const slot = slots.get(id) ?? {};
    // The same engine may report an identity twice only for a damaged result; the first one wins.
    slot[key] ??= span;
    slots.set(id, slot);
  }
}

export function reconcileMatches(outcome: RecognitionOutcome): Reconciliation {
  const slots = new Map<string, Slot>();
  addAll(slots, outcome.dfa, "dfa");
  addAll(slots, outcome.regex, "regex");

  const bothRan = outcome.dfa.status === "OK" && outcome.regex.status === "OK";
  const warnings: string[] = [];
  const agreement = { both: 0, dfaOnly: 0, regexOnly: 0 };
  const matches: ReconciledMatch[] = [];

  for (const [matchId, slot] of slots) {
    const base = (slot.dfa ?? slot.regex)!;
    const ids = new Set<string>([...(slot.dfa?.entryIds ?? []), ...(slot.regex?.entryIds ?? [])]);
    const recognitionSource = slot.dfa && slot.regex ? "BOTH" : slot.dfa ? "DFA_ONLY" : "REGEX_ONLY";
    if (recognitionSource === "BOTH") {
      agreement.both++;
      if (!sameSet(slot.dfa!.entryIds, slot.regex!.entryIds)) {
        warnings.push(`DFA and Regex gave different dictionary entries for "${base.matchedText}"; both sets are kept.`);
      }
    } else if (recognitionSource === "DFA_ONLY") {
      agreement.dfaOnly++;
      if (bothRan) warnings.push(`Only the DFA recognised "${base.matchedText}" (characters ${base.originalStart}–${base.originalEnd}).`);
    } else {
      agreement.regexOnly++;
      if (bothRan) warnings.push(`Only the Regex engine recognised "${base.matchedText}" (characters ${base.originalStart}–${base.originalEnd}).`);
    }
    matches.push({
      matchId,
      normalizedPattern: base.normalizedPattern,
      matchedText: base.matchedText,
      dictionaryEntryIds: [...ids].sort(),
      startTokenIndex: base.startTokenIndex,
      endTokenIndex: base.endTokenIndex,
      originalStart: base.originalStart,
      originalEnd: base.originalEnd,
      recognitionSource,
      dfaReference: slot.dfa?.reference,
      regexPatternId: slot.regex?.reference,
    });
  }
  matches.sort((a, b) => a.originalStart - b.originalStart || b.originalEnd - a.originalEnd || (a.matchId < b.matchId ? -1 : a.matchId > b.matchId ? 1 : 0));
  return { matches, warnings, agreement };
}
