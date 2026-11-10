/**
 * Failure links (Aho–Corasick), built breadth-first.
 *
 * failure(s) is the state for the LONGEST PROPER SUFFIX of s's path that is also a prefix of some pattern.
 * Example with patterns "a b c" and "b c d": the path of "a b c" ends in "b c", which is a prefix of "b c d",
 * so failure("a b c") = the state of "b c". If the automaton is reading "a b c" and the next token is "d", it
 * does not restart: the failure link carries it straight into "b c d".
 *
 * Failure links are what make δ total (see types.ts): a missing edge is resolved through the failure chain,
 * which always ends at q0, so every (state, token) pair has exactly one next state.
 *
 * Breadth-first order guarantees a state's failure target (always shallower) is finished before it is needed.
 * Cost: O(P) amortised, with P the total number of pattern tokens.
 */
import type { DfaState } from "../types.ts";

export function buildFailureLinks(states: DfaState[]): number {
  const root = states[0]!;
  const queue: number[] = [];

  // Depth-1 states fail to the root.
  for (const child of root.transitions?.values() ?? []) {
    const state = states[child]!;
    state.failure = 0;
    queue.push(child);
  }

  let linked = queue.length;
  for (let head = 0; head < queue.length; head++) {
    const state = states[queue[head]!]!;
    // Finish this state's own output links (its failure target was completed earlier, at a smaller depth).
    const failureState = states[state.failure]!;
    state.dictionaryLink = failureState.outputs.length > 0 ? failureState.index : failureState.dictionaryLink;
    state.accepting = state.outputs.length > 0 || state.dictionaryLink >= 0;

    if (!state.transitions) continue;
    for (const [tokenId, childIndex] of state.transitions) {
      const child = states[childIndex]!;
      // Walk the failure chain of `state` until a state with an edge for this token is found (or the root).
      let f = state.failure;
      while (f !== 0 && !states[f]!.transitions?.has(tokenId)) f = states[f]!.failure;
      child.failure = states[f]!.transitions?.get(tokenId) ?? 0;
      queue.push(childIndex);
      linked++;
    }
  }
  return linked;
}
