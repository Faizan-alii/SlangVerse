/**
 * Builds the automaton: patterns → trie (states) → failure links → statistics and report.
 * The result is immutable in practice: build once, reuse for every sentence, rebuild only when the dictionary changes.
 */
import type { BuildOptions, BuildReport, DfaDictionaryEntry, DuplicatePattern, PatternKind, PatternSpec, SkippedPattern, SlangAutomaton } from "../types.ts";
import { extractPatterns } from "../utils/patternExtractor.ts";
import { buildFailureLinks } from "./failureLinkBuilder.ts";
import { createTrie, insertPattern, pathTokens } from "./trieBuilder.ts";

/** Builds an automaton from normalised patterns. */
export function buildAutomatonFromPatterns(
  patterns: readonly PatternSpec[],
  context: { entryCount: number; skipped?: SkippedPattern[] } = { entryCount: 0 },
): SlangAutomaton {
  const started = performance.now();
  const trie = createTrie();
  const patternsByKind: Record<PatternKind, number> = { term: 0, "alternative-spelling": 0, abbreviation: 0 };

  for (const pattern of patterns) {
    insertPattern(trie, pattern.tokens, { entryId: pattern.entryId, kind: pattern.kind, text: pattern.text });
    patternsByKind[pattern.kind]++;
  }
  const failureLinkCount = buildFailureLinks(trie.states);

  const duplicates: DuplicatePattern[] = [];
  let distinctPatternCount = 0;
  let acceptingStateCount = 0;
  let maxDepth = 0;
  for (const state of trie.states) {
    if (state.depth > maxDepth) maxDepth = state.depth;
    if (state.accepting) acceptingStateCount++;
    if (state.outputs.length > 0) {
      distinctPatternCount++;
      if (state.outputs.length > 1) {
        duplicates.push({ tokens: pathTokens(trie.states, trie.alphabetTokens, state.index), stateId: state.id, entryIds: state.outputs.map((o) => o.entryId) });
      }
    }
  }

  const report: BuildReport = { entryCount: context.entryCount, patternsByKind, skippedPatterns: context.skipped ?? [], duplicatePatterns: duplicates };
  return {
    states: trie.states,
    alphabet: trie.alphabet,
    alphabetTokens: trie.alphabetTokens,
    stats: {
      patternCount: patterns.length,
      distinctPatternCount,
      stateCount: trie.states.length,
      transitionCount: trie.transitionCount,
      failureLinkCount,
      acceptingStateCount,
      alphabetSize: trie.alphabetTokens.length,
      maxDepth,
      buildMilliseconds: performance.now() - started,
    },
    report,
  };
}

/** Builds the automaton for a dictionary: the single entry point that reads dictionary entries. */
export function buildAutomaton(entries: readonly DfaDictionaryEntry[], options: BuildOptions = {}): SlangAutomaton {
  const { patterns, skipped } = extractPatterns(entries, options);
  return buildAutomatonFromPatterns(patterns, { entryCount: entries.length, skipped });
}
