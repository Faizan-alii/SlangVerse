/** Plain-number summaries of a translation run. */
import type { AgreementSummary, EngineRun, EngineSummary, ProcessingSummary, ReconciledMatch, ResolvedSlangMatch, SuppressedMatch } from "../types.ts";

export function summarizeEngine(run: EngineRun): EngineSummary {
  return { status: run.status, engineStatus: run.engineStatus, matches: run.spans.length, ...(run.error ? { error: run.error } : {}) };
}

export function buildProcessingSummary(args: {
  totalTokens: number;
  dfa: EngineRun;
  regex: EngineRun;
  reconciled: readonly ReconciledMatch[];
  selected: readonly ResolvedSlangMatch[];
  suppressed: readonly SuppressedMatch[];
  agreement: AgreementSummary;
}): ProcessingSummary {
  return {
    totalTokens: args.totalTokens,
    totalMatches: args.selected.length,
    dfaMatches: args.dfa.spans.length,
    regexMatches: args.regex.spans.length,
    reconciledMatches: args.reconciled.length,
    confirmedByBoth: args.agreement.both,
    suppressedMatches: args.suppressed.length,
    replacedMatches: args.selected.filter((m) => m.replacementText !== null).length,
    ambiguousMatches: args.selected.filter((m) => m.isAmbiguous).length,
  };
}

export const EMPTY_SUMMARY: ProcessingSummary = {
  totalTokens: 0,
  totalMatches: 0,
  dfaMatches: 0,
  regexMatches: 0,
  reconciledMatches: 0,
  confirmedByBoth: 0,
  suppressedMatches: 0,
  replacedMatches: 0,
  ambiguousMatches: 0,
};
