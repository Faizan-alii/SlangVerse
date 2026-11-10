/**
 * DFA execution: reads the Phase 03 tokens left to right and moves through the automaton.
 *
 * For every token:
 *   1. look up its alphabet symbol (a token outside the dictionary alphabet is the symbol ⊥),
 *   2. compute the single next state δ(current, token),
 *   3. if the next state is accepting, record every pattern that ends at this token,
 *   4. record a trace row (optional),
 * then continue from the next state. The input is read exactly once, in order, and never tokenised again.
 *
 * Complexity for N tokens and Z reported occurrences: O(N + Z) amortised (see transitionResolver.ts).
 */
import type { PreprocessingResult } from "../../../preprocessing/types.ts";
import type {
  DFAExecutionResult,
  DFAStatus,
  DFATraceStep,
  ExecutionOptions,
  RawHit,
  SlangAutomaton,
  SlangMatch,
} from "../types.ts";
import { applyMatchPolicy } from "./matchCollector.ts";
import { failurePath, nextState, resolveTransition } from "./transitionResolver.ts";
import { pathTokens } from "./trieBuilder.ts";

function isPreprocessingResult(value: unknown): value is PreprocessingResult {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Partial<PreprocessingResult>;
  return (
    typeof v.originalText === "string" &&
    typeof v.status === "string" &&
    Array.isArray(v.tokens) &&
    Array.isArray(v.tokenDetails) &&
    v.tokens.length === v.tokenDetails.length &&
    v.tokens.every((t) => typeof t === "string")
  );
}

function emptyResult(automaton: SlangAutomaton, status: DFAStatus, warnings: string[], policy: DFAExecutionResult["policy"]): DFAExecutionResult {
  const q0 = automaton.states[0]!.id;
  return { status, totalTokensProcessed: 0, totalMatches: 0, candidateMatches: 0, matches: [], initialStateId: q0, finalStateId: q0, trace: [], warnings, policy };
}

/**
 * Lightweight run over plain tokens (no preprocessing result, no trace): every pattern occurrence, unfiltered.
 * `executeDFA` does the same walk with a trace and a match policy; tests check that both agree.
 */
export function findHits(automaton: SlangAutomaton, tokens: readonly string[]): RawHit[] {
  const { states, alphabet } = automaton;
  const hits: RawHit[] = [];
  let current = 0;
  for (let i = 0; i < tokens.length; i++) {
    current = nextState(states, current, alphabet.get(tokens[i]!) ?? -1);
    const reached = states[current]!;
    if (!reached.accepting) continue;
    let h = reached.outputs.length > 0 ? current : reached.dictionaryLink;
    while (h >= 0) {
      hits.push({ startTokenIndex: i - states[h]!.depth + 1, endTokenIndex: i, stateIndex: h });
      h = states[h]!.dictionaryLink;
    }
  }
  return hits;
}

export function executeDFA(input: PreprocessingResult, automaton: SlangAutomaton, options: ExecutionOptions = {}): DFAExecutionResult {
  const policy = options.matchPolicy ?? "maximal";
  const wantTrace = options.trace ?? true;

  if (!isPreprocessingResult(input)) return emptyResult(automaton, "INVALID_INPUT", ["Input is not a valid preprocessing result."], policy);
  if (input.status === "INVALID_INPUT") return emptyResult(automaton, "INVALID_INPUT", ["Preprocessing rejected the input.", ...input.warnings], policy);
  if (input.status === "EMPTY_INPUT") return emptyResult(automaton, "EMPTY_INPUT", ["Input is empty or contains only whitespace."], policy);
  if (input.tokens.length === 0) return emptyResult(automaton, "EMPTY_INPUT", ["Input contains no word tokens."], policy);

  const { states, alphabet, alphabetTokens } = automaton;
  const { tokens, tokenDetails } = input;
  const hits: RawHit[] = [];
  const trace: DFATraceStep[] = [];
  let current = 0;

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]!;
    const tokenId = alphabet.get(token) ?? -1;

    let next: number;
    if (wantTrace) {
      const resolution = resolveTransition(states, current, tokenId);
      next = resolution.next;
      const path = resolution.failureHops > 0 ? failurePath(states, current, tokenId).map((s) => states[s]!.id) : [];
      trace.push({
        step: i + 1,
        tokenIndex: i,
        token,
        inAlphabet: tokenId >= 0,
        currentStateId: states[current]!.id,
        nextStateId: states[next]!.id,
        transitionType: resolution.type,
        failurePath: path,
        isAccepting: states[next]!.accepting,
        acceptedEntryIds: [],
      });
    } else {
      next = nextState(states, current, tokenId);
    }

    // Every pattern that ends at this token: the state's own patterns, then shorter ones through dictionary links.
    const reached = states[next]!;
    if (reached.accepting) {
      let h = reached.outputs.length > 0 ? next : reached.dictionaryLink;
      while (h >= 0) {
        const state = states[h]!;
        hits.push({ startTokenIndex: i - state.depth + 1, endTokenIndex: i, stateIndex: h });
        if (wantTrace) for (const ref of state.outputs) trace[trace.length - 1]!.acceptedEntryIds.push(ref.entryId);
        h = state.dictionaryLink;
      }
    }
    current = next;
  }

  const kept = applyMatchPolicy(hits, policy);
  const matches: SlangMatch[] = kept.map((hit) => {
    const state = states[hit.stateIndex]!;
    const first = tokenDetails[hit.startTokenIndex]!;
    const last = tokenDetails[hit.endTokenIndex]!;
    return {
      entryIds: state.outputs.map((o) => o.entryId),
      sources: state.outputs,
      matchedText: input.originalText.slice(first.originalStart, last.originalEnd),
      normalizedPattern: pathTokens(states, alphabetTokens, hit.stateIndex),
      startTokenIndex: hit.startTokenIndex,
      endTokenIndex: hit.endTokenIndex,
      originalStart: first.originalStart,
      originalEnd: last.originalEnd,
      acceptingStateId: state.id,
    };
  });

  return {
    status: matches.length > 0 ? "MATCH_FOUND" : "NO_MATCH",
    totalTokensProcessed: tokens.length,
    totalMatches: matches.length,
    candidateMatches: hits.length,
    matches,
    initialStateId: states[0]!.id,
    finalStateId: states[current]!.id,
    trace,
    warnings: [],
    policy,
  };
}
