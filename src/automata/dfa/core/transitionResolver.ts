/**
 * The transition function δ: Q × Σ → Q.
 *
 *   δ(q, a) = goto(q, a)          if q has an explicit edge labelled a
 *           = δ(failure(q), a)    otherwise, for q ≠ q0
 *           = q0                  otherwise, for q = q0
 *   δ(q, ⊥) = q0                  for every token ⊥ that is not in the dictionary alphabet
 *
 * It is deterministic: for each (state, token) the rules above give exactly one next state, and the failure
 * chain is finite because every failure link goes to a strictly shallower state and ends at q0.
 *
 * Cost: following failure links takes extra steps for one token, but each link moves the automaton to a
 * shallower state and each token deepens it by at most one, so reading N tokens takes O(N) link steps in total
 * (amortised constant per token, not constant in the worst case for a single token).
 * `buildDenseTable` materialises the whole table for small automata; tests use it as an independent check.
 */
import type { DfaState, Resolution, SlangAutomaton } from "../types.ts";

/** Fast path: only the next state. `tokenId` is -1 for ⊥ (a token outside the dictionary alphabet). */
export function nextState(states: readonly DfaState[], current: number, tokenId: number): number {
  if (tokenId < 0) return 0;
  let s = current;
  for (;;) {
    const next = states[s]!.transitions?.get(tokenId);
    if (next !== undefined) return next;
    if (s === 0) return 0;
    s = states[s]!.failure;
  }
}

/** Same function with an explanation of how the next state was reached. Used for traces. */
export function resolveTransition(states: readonly DfaState[], current: number, tokenId: number): Resolution {
  if (tokenId < 0) return { next: 0, type: "ROOT_FALLBACK", failureHops: 0 };
  let s = current;
  let hops = 0;
  for (;;) {
    const next = states[s]!.transitions?.get(tokenId);
    if (next !== undefined) return { next, type: hops === 0 ? "DIRECT" : "FAILURE", failureHops: hops };
    if (s === 0) return { next: 0, type: "ROOT_FALLBACK", failureHops: hops };
    s = states[s]!.failure;
    hops++;
  }
}

/** The failure states passed through, in order, when reading `tokenId` from `current` (empty for DIRECT). */
export function failurePath(states: readonly DfaState[], current: number, tokenId: number): number[] {
  const path: number[] = [];
  if (tokenId < 0) return path;
  let s = current;
  while (states[s]!.transitions?.get(tokenId) === undefined && s !== 0) {
    s = states[s]!.failure;
    path.push(s);
  }
  return path;
}

export interface DenseTable {
  alphabetSize: number;
  /** δ(q, a) for a in Σ_dict. For ⊥ the answer is always 0. */
  get(state: number, tokenId: number): number;
}

/**
 * The full transition table computed the textbook way: states in breadth-first order,
 * row(q) = explicit edges of q, completed from row(failure(q)). No failure-chain walking at lookup time.
 * Size |Q| × |Σ_dict|, so only meant for small automata (tests, documentation).
 */
export function buildDenseTable(automaton: Pick<SlangAutomaton, "states" | "alphabetTokens">): DenseTable {
  const { states } = automaton;
  const width = automaton.alphabetTokens.length;
  const table = new Int32Array(states.length * width);
  const order = [...states].sort((a, b) => a.depth - b.depth || a.index - b.index);
  for (const state of order) {
    const row = state.index * width;
    for (let a = 0; a < width; a++) {
      const explicit = state.transitions?.get(a);
      table[row + a] = explicit !== undefined ? explicit : state.index === 0 ? 0 : table[state.failure * width + a]!;
    }
  }
  return { alphabetSize: width, get: (state, tokenId) => (tokenId < 0 ? 0 : table[state * width + tokenId]!) };
}
