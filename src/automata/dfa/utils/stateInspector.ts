/**
 * Read-only views of the automaton for documentation, the DFA Lab and tests.
 * The automaton itself stores compact numeric data; these helpers turn it into readable rows.
 */
import { pathTokens } from "../core/trieBuilder.ts";
import type { PatternRef, SlangAutomaton } from "../types.ts";

export interface StateView {
  id: string;
  depth: number;
  /** Tokens on the path from q0, e.g. ["no", "cap"]. */
  path: string[];
  accepting: boolean;
  /** Patterns that end exactly at this state. */
  patterns: PatternRef[];
  failureId: string;
  /** Explicit edges, in insertion order. */
  transitions: Array<{ token: string; to: string }>;
}

export function describeState(automaton: SlangAutomaton, index: number): StateView {
  const state = automaton.states[index];
  if (!state) throw new RangeError(`No state with index ${index}`);
  return {
    id: state.id,
    depth: state.depth,
    path: pathTokens(automaton.states, automaton.alphabetTokens, index),
    accepting: state.accepting,
    patterns: state.outputs,
    failureId: automaton.states[state.failure]!.id,
    transitions: [...(state.transitions ?? [])].map(([tokenId, to]) => ({ token: automaton.alphabetTokens[tokenId]!, to: automaton.states[to]!.id })),
  };
}

/** The state reached from q0 by reading exactly `tokens` along explicit edges, or null if no such path exists. */
export function findStateByPath(automaton: SlangAutomaton, tokens: readonly string[]): number | null {
  let current = 0;
  for (const token of tokens) {
    const id = automaton.alphabet.get(token);
    const next = id === undefined ? undefined : automaton.states[current]!.transitions?.get(id);
    if (next === undefined) return null;
    current = next;
  }
  return current;
}

/** The formal 5-tuple M = (Q, Σ, δ, q0, F) described with real numbers from this automaton. */
export interface FormalDefinition {
  stateCount: number;
  /** |Σ|: dictionary tokens plus the extra symbol ⊥. */
  alphabetSize: number;
  dictionaryAlphabetSize: number;
  initialState: string;
  acceptingStateCount: number;
  /** Explicit edges stored (goto). */
  explicitTransitions: number;
  /** Size of the complete function's domain, |Q| × |Σ|. */
  totalTransitions: number;
}

export function describeFormalDefinition(automaton: SlangAutomaton): FormalDefinition {
  const { stats, states } = automaton;
  return {
    stateCount: stats.stateCount,
    alphabetSize: stats.alphabetSize + 1,
    dictionaryAlphabetSize: stats.alphabetSize,
    initialState: states[0]!.id,
    acceptingStateCount: stats.acceptingStateCount,
    explicitTransitions: stats.transitionCount,
    totalTransitions: stats.stateCount * (stats.alphabetSize + 1),
  };
}
