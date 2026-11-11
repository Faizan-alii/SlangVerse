/**
 * Builds the visualizer's DFA models from a real dictionary expression.
 *
 *   scanner  The REAL Phase 04 automaton for this one expression (`buildSlangDFA`), with δ read from the Phase 04
 *            transition function (`resolveTransition`) for every state and every symbol of Σ ∪ {⊥}. This is the
 *            machine the translator runs, shown small. It has no dead state: a symbol that does not continue the
 *            phrase sends it back along a failure link or to q0, because it keeps scanning the rest of the sentence.
 *   exact    A DFA that accepts only this exact sequence, over Σ = the distinct symbols of the sequence. Token-level
 *            models take their path from the real trie edges of the Phase 04 automaton; every other (state, symbol)
 *            pair goes to an explicit dead state, which loops to itself on every symbol. Character-level models use
 *            the same construction over letters. These are educational: the translator does not run them.
 *
 * Both are complete: exactly one transition for every (state, symbol).
 */
import { buildSlangDFA } from "../../dfa/services/slangDfaService.ts";
import { resolveTransition } from "../../dfa/core/transitionResolver.ts";
import type { SlangAutomaton } from "../../dfa/types.ts";
import { normalizeDictionaryTerm } from "../../../preprocessing/core/textTokenizer.ts";
import { DEAD_STATE_ID, OTHER_SYMBOL, SPACE_SYMBOL, type DfaModel, type ExpressionInfo, type SymbolLevel, type VizState, type VizTransition } from "../types.ts";

/** Character-level models are offered for single words of at most this many letters, so the diagram stays readable. */
export const MAX_CHARACTER_LEVEL_LENGTH = 10;

function singlePatternAutomaton(expression: ExpressionInfo): { automaton: SlangAutomaton; tokens: string[] } {
  const tokens = normalizeDictionaryTerm(expression.term);
  if (tokens.length === 0) throw new Error(`"${expression.term}" has no word tokens, so it has no automaton.`);
  const automaton = buildSlangDFA([{ id: expression.id, term: expression.term, alternativeSpellings: [], abbreviations: [] }]);
  return { automaton, tokens };
}

function deadState(): VizState {
  return { id: DEAD_STATE_ID, label: "DEAD", depth: 0, isInitial: false, isAccepting: false, isDead: true };
}

/** The Phase 04 automaton for one expression, with its complete δ over Σ ∪ {⊥}. */
export function buildScannerModel(expression: ExpressionInfo): DfaModel {
  const { automaton, tokens } = singlePatternAutomaton(expression);
  const { states: raw, alphabetTokens } = automaton;

  const states: VizState[] = raw.map((s) => ({
    id: s.id,
    label: s.id,
    depth: s.depth,
    isInitial: s.index === 0,
    isAccepting: s.accepting,
    isDead: false,
  }));
  const transitions: VizTransition[] = [];
  for (const s of raw) {
    for (let a = 0; a < alphabetTokens.length; a++) {
      const r = resolveTransition(raw, s.index, a);
      transitions.push({ from: s.id, symbol: alphabetTokens[a]!, to: raw[r.next]!.id, via: r.type, failureHops: r.failureHops });
    }
    const other = resolveTransition(raw, s.index, -1);
    transitions.push({ from: s.id, symbol: OTHER_SYMBOL, to: raw[other.next]!.id, via: other.type, failureHops: other.failureHops });
  }

  return {
    id: `${expression.id}:token-scanner`,
    expression,
    kind: "scanner",
    level: "token",
    states,
    alphabet: [...alphabetTokens, OTHER_SYMBOL],
    transitions,
    initialStateId: raw[0]!.id,
    acceptingStateIds: states.filter((s) => s.isAccepting).map((s) => s.id),
    deadStateId: null,
    pattern: tokens,
    origin: "Built by the Phase 04 DFA builder from this one dictionary expression. Every transition comes from the Phase 04 transition function.",
  };
}

/** Shared construction of an exact-sequence DFA from a chain of states. */
function exactModel(args: {
  expression: ExpressionInfo;
  level: SymbolLevel;
  pattern: string[];
  alphabet: string[];
  chainIds: string[];
  origin: string;
}): DfaModel {
  const { pattern, alphabet, chainIds } = args;
  const last = pattern.length;
  const states: VizState[] = chainIds.map((id, depth) => ({ id, label: id, depth, isInitial: depth === 0, isAccepting: depth === last, isDead: false }));
  states.push(deadState());

  const transitions: VizTransition[] = [];
  chainIds.forEach((id, depth) => {
    for (const symbol of alphabet) {
      const forward = depth < last && symbol === pattern[depth];
      transitions.push(forward ? { from: id, symbol, to: chainIds[depth + 1]!, via: "DIRECT" } : { from: id, symbol, to: DEAD_STATE_ID, via: "TO_DEAD" });
    }
  });
  for (const symbol of alphabet) transitions.push({ from: DEAD_STATE_ID, symbol, to: DEAD_STATE_ID, via: "IN_DEAD" });

  return {
    id: `${args.expression.id}:${args.level}-exact`,
    expression: args.expression,
    kind: "exact",
    level: args.level,
    states,
    alphabet,
    transitions,
    initialStateId: chainIds[0]!,
    acceptingStateIds: [chainIds[last]!],
    deadStateId: DEAD_STATE_ID,
    pattern,
    origin: args.origin,
  };
}

/**
 * Token-level exact-match DFA. The chain of states and the edge labels are read from the explicit trie edges of the
 * Phase 04 automaton built for this expression; the dead state completes δ.
 */
export function buildExactTokenModel(expression: ExpressionInfo): DfaModel {
  const { automaton, tokens } = singlePatternAutomaton(expression);
  const chainIds: string[] = [automaton.states[0]!.id];
  let current = 0;
  for (const token of tokens) {
    const id = automaton.alphabet.get(token);
    const next = id === undefined ? undefined : automaton.states[current]!.transitions?.get(id);
    if (next === undefined) throw new Error(`The Phase 04 automaton has no edge for "${token}" at ${automaton.states[current]!.id}.`);
    chainIds.push(automaton.states[next]!.id);
    current = next;
  }
  return exactModel({
    expression,
    level: "token",
    pattern: tokens,
    alphabet: [...automaton.alphabetTokens],
    chainIds,
    origin: "The state chain and its labels are the explicit edges of the Phase 04 automaton for this expression. Every other (state, token) pair goes to an explicit dead state.",
  });
}

/** The expression as characters, with a space written ␣. */
export function expressionCharacters(tokens: readonly string[]): string[] {
  return [...tokens.join(" ")].map((c) => (c === " " ? SPACE_SYMBOL : c));
}

/** Character-level exact-match DFA over the letters of the expression. Educational: the translator works on tokens. */
export function buildExactCharacterModel(expression: ExpressionInfo): DfaModel {
  const tokens = normalizeDictionaryTerm(expression.term);
  if (tokens.length === 0) throw new Error(`"${expression.term}" has no word tokens, so it has no automaton.`);
  const pattern = expressionCharacters(tokens);
  const alphabet = [...new Set(pattern)];
  return exactModel({
    expression,
    level: "character",
    pattern,
    alphabet,
    chainIds: Array.from({ length: pattern.length + 1 }, (_, i) => `q${i}`),
    origin: "A textbook character-level automaton for the spelling of this expression. It is not built by Phase 04, which works on tokens.",
  });
}

export interface ExpressionModels {
  scanner: DfaModel;
  exactToken: DfaModel;
  /** Null when the expression is not a single short word. */
  exactCharacter: DfaModel | null;
  /** Why there is no character-level model. */
  characterUnavailableReason?: string;
}

export function buildExpressionModels(expression: ExpressionInfo): ExpressionModels {
  const tokens = normalizeDictionaryTerm(expression.term);
  const scanner = buildScannerModel(expression);
  const exactToken = buildExactTokenModel(expression);
  const single = tokens.length === 1;
  const short = single && tokens[0]!.length <= MAX_CHARACTER_LEVEL_LENGTH;
  return {
    scanner,
    exactToken,
    exactCharacter: short ? buildExactCharacterModel(expression) : null,
    ...(short ? {} : { characterUnavailableReason: single ? `The word has more than ${MAX_CHARACTER_LEVEL_LENGTH} letters, so its letter-level diagram would be too wide.` : "Character-level diagrams are offered for single words only." }),
  };
}

/** Looks up δ(state, symbol) in a model. Returns undefined when the pair is not defined. */
export interface TransitionIndex {
  get(state: string, symbol: string): VizTransition | undefined;
}

export function createTransitionIndex(model: Pick<DfaModel, "transitions">): TransitionIndex {
  const map = new Map<string, VizTransition>();
  for (const t of model.transitions) {
    const key = `${t.from}\u0000${t.symbol}`;
    if (!map.has(key)) map.set(key, t); // a duplicate is a validation error; the first one is used
  }
  return { get: (state, symbol) => map.get(`${state}\u0000${symbol}`) };
}
