/**
 * Trie construction and state generation.
 *
 * Each distinct prefix of a pattern becomes one state, so patterns that start with the same tokens share
 * states: "no cap" and "no way" share the state reached after "no". States are never written by hand; they
 * are created here, in insertion order, with readable ids q0, q1, q2, …
 */
import type { DfaState, PatternRef } from "../types.ts";

export interface Trie {
  states: DfaState[];
  /** Σ_dict: token → alphabet id. */
  alphabet: Map<string, number>;
  alphabetTokens: string[];
  transitionCount: number;
}

const NO_OUTPUTS: PatternRef[] = [];

function makeState(index: number, depth: number, parent: number, viaToken: number): DfaState {
  return { id: `q${index}`, index, depth, parent, viaToken, transitions: null, failure: 0, outputs: NO_OUTPUTS, dictionaryLink: -1, accepting: false };
}

/** A trie containing only the initial state q0. */
export function createTrie(): Trie {
  return { states: [makeState(0, 0, -1, -1)], alphabet: new Map(), alphabetTokens: [], transitionCount: 0 };
}

function internToken(trie: Trie, token: string): number {
  let id = trie.alphabet.get(token);
  if (id === undefined) {
    id = trie.alphabetTokens.length;
    trie.alphabet.set(token, id);
    trie.alphabetTokens.push(token);
  }
  return id;
}

/**
 * Inserts one token sequence and records `ref` on the state where it ends.
 * Returns that state's index. A second reference from the SAME entry to the SAME sequence is ignored;
 * references from different entries are all kept (duplicate patterns lose no dictionary information).
 */
export function insertPattern(trie: Trie, tokens: readonly string[], ref: PatternRef): number {
  let current = 0;
  for (const token of tokens) {
    const tokenId = internToken(trie, token);
    const state = trie.states[current]!;
    let next = state.transitions?.get(tokenId);
    if (next === undefined) {
      next = trie.states.length;
      trie.states.push(makeState(next, state.depth + 1, current, tokenId));
      (state.transitions ??= new Map()).set(tokenId, next);
      trie.transitionCount++;
    }
    current = next;
  }
  const end = trie.states[current]!;
  if (!end.outputs.some((o) => o.entryId === ref.entryId)) end.outputs = end.outputs === NO_OUTPUTS ? [ref] : [...end.outputs, ref];
  return current;
}

/** The tokens on the path from q0 to `stateIndex`. */
export function pathTokens(states: readonly DfaState[], alphabetTokens: readonly string[], stateIndex: number): string[] {
  const path: string[] = [];
  for (let s = states[stateIndex]!; s.parent >= 0; s = states[s.parent]!) path.push(alphabetTokens[s.viaToken]!);
  return path.reverse();
}
