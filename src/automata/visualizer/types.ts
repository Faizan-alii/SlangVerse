/**
 * Types for the DFA Visualizer (Phase 07).
 *
 * A `DfaModel` is a complete, explicit DFA  M = (Q, Σ, δ, q0, F):
 *   Q  `states`            every state, including an explicit dead state when the model has one
 *   Σ  `alphabet`          every input symbol the DFA is defined over
 *   δ  `transitions`       exactly one entry for every (state, symbol) pair: the single source of truth that the
 *                          diagram, the transition table, the information panel and the simulator all read
 *   q0 `initialStateId`
 *   F  `acceptingStateIds`
 *
 * Nothing here depends on React.
 */

/** The symbol for "any token that is not in the dictionary alphabet" (Phase 04's ⊥). */
export const OTHER_SYMBOL = "⊥";
/** How a space is written in character-level automata. */
export const SPACE_SYMBOL = "␣";
export const DEAD_STATE_ID = "qdead";

/** `scanner`: the real Phase 04 automaton for one expression (it keeps scanning a sentence). `exact`: accepts only that expression. */
export type ModelKind = "scanner" | "exact";
/** `token`: symbols are Phase 03 tokens (words). `character`: symbols are letters. */
export type SymbolLevel = "token" | "character";

/** How a transition was obtained. */
export type TransitionVia =
  /** An explicit trie edge of the Phase 04 automaton. */
  | "DIRECT"
  /** Phase 04: no edge in this state, so a failure link supplied the next state. */
  | "FAILURE"
  /** Phase 04: nothing matched anywhere on the failure chain (or the symbol is ⊥), so the automaton returns to q0. */
  | "ROOT_FALLBACK"
  /** Exact-match model: the symbol is not the one expected, so the automaton enters the dead state. */
  | "TO_DEAD"
  /** Exact-match model: a transition inside the dead state (always a self-loop). */
  | "IN_DEAD";

export interface VizState {
  id: string;
  /** Text drawn inside the circle (the id, or "DEAD" for the dead state). */
  label: string;
  /** Number of symbols consumed on the way from q0 along the expression (0 for q0 and for the dead state). */
  depth: number;
  isInitial: boolean;
  isAccepting: boolean;
  isDead: boolean;
}

export interface VizTransition {
  from: string;
  symbol: string;
  to: string;
  via: TransitionVia;
  /** Phase 04 only: failure links followed to find the next state. */
  failureHops?: number;
}

export interface ExpressionInfo {
  /** Dictionary entry id. */
  id: string;
  term: string;
  meaning: string;
}

export interface DfaModel {
  /** Unique id, e.g. "no-cap:token-scanner". */
  id: string;
  expression: ExpressionInfo;
  kind: ModelKind;
  level: SymbolLevel;
  states: VizState[];
  /** Σ. For scanner models it ends with ⊥. */
  alphabet: string[];
  transitions: VizTransition[];
  initialStateId: string;
  acceptingStateIds: string[];
  /** The explicit dead state, or null when the DFA has none (the scanner never dies: it falls back to q0). */
  deadStateId: string | null;
  /** The expression as a symbol sequence (tokens or characters). */
  pattern: string[];
  /** One sentence on where this automaton comes from. */
  origin: string;
}

export interface ValidationCheck {
  name: string;
  passed: boolean;
  detail: string;
}

export interface ModelValidationReport {
  valid: boolean;
  checks: ValidationCheck[];
  issues: string[];
}

export type StepKind = "START" | "TRANSITION";

/** One row of an execution trace. Step 0 is the start; every later step consumes one symbol. */
export interface ExecutionStep {
  step: number;
  kind: StepKind;
  /** The symbol the automaton read (after mapping to ⊥ if the model allows it), or null for the start. */
  symbol: string | null;
  /** The symbol as typed, when it was mapped to ⊥. */
  typedAs?: string;
  from: string | null;
  to: string;
  toIsAccepting: boolean;
  toIsDead: boolean;
  /** True when `from === to`. */
  isSelfLoop: boolean;
  via?: TransitionVia;
  /** Plain-English reason for this transition. */
  explanation: string;
}

export type ExecutionStatus = "ACCEPTED" | "REJECTED" | "EMPTY_INPUT" | "INVALID_INPUT";

export interface InvalidSymbol {
  /** Position in the input symbol list. */
  index: number;
  symbol: string;
  message: string;
}

export interface ExecutionResult {
  status: ExecutionStatus;
  /** The input as a symbol list (tokens or characters). */
  symbols: string[];
  /** Step 0 plus one step per symbol consumed. */
  steps: ExecutionStep[];
  finalStateId: string;
  /** Whether the final state is in F. */
  finalAccepting: boolean;
  /** Step numbers at which an accepting state was entered (for the scanner these are the matches). */
  acceptingSteps: number[];
  /** Step number at which the dead state was first entered, if it was. */
  deadAtStep?: number;
  invalid?: InvalidSymbol;
  /** One or two sentences explaining the outcome. */
  summary: string;
}

export type PlaybackStatus = "idle" | "running" | "paused" | "done";
export type PlaybackSpeed = "slow" | "normal" | "fast";

export interface PlaybackState {
  status: PlaybackStatus;
  /** The input as typed. */
  input: string;
  /** The finished execution for the current input and model (computed once from the model's δ). */
  result: ExecutionResult | null;
  /** How many steps of `result.steps` are revealed (1 = only the start). */
  revealed: number;
  speed: PlaybackSpeed;
}
