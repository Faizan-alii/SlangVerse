/**
 * Types for the SlangVerse DFA (Phase 04).
 *
 * Formal definition   M = (Q, Σ, δ, q0, F)
 *   Q   the states. One state per distinct prefix of a dictionary pattern, so Q is generated from the dictionary.
 *   Σ   the alphabet: the distinct normalised tokens that occur in dictionary patterns (Σ_dict), plus one extra
 *       symbol ⊥ that stands for "any token that is not in Σ_dict". Σ = Σ_dict ∪ {⊥}.
 *   δ   the transition function Q × Σ → Q. It is TOTAL: every (state, symbol) pair has exactly one next state.
 *       It is stored compactly as the explicit trie edges (`goto`) plus failure links, and computed on demand:
 *           δ(q, a) = goto(q, a)            if that edge exists
 *                   = δ(failure(q), a)      otherwise (q ≠ q0)
 *                   = q0                    otherwise (q = q0, and for ⊥)
 *   q0  the initial state (index 0, the empty prefix).
 *   F   the accepting states: states whose path ends with at least one complete dictionary pattern.
 *
 * Tokens come from the Phase 03 preprocessing engine (`PreprocessingResult.tokens`). Nothing here depends on React.
 */

/** Which dictionary field a pattern came from. */
export type PatternKind = "term" | "alternative-spelling" | "abbreviation";

/** The part of a dictionary entry the automaton needs. `SlangEntry` satisfies it; synthetic benchmark entries do too. */
export interface DfaDictionaryEntry {
  id: string;
  term: string;
  alternativeSpellings: readonly string[];
  abbreviations: readonly string[];
}

/** A reference from an accepting state back to the dictionary. Definitions are NOT copied into the automaton. */
export interface PatternRef {
  entryId: string;
  kind: PatternKind;
  /** The dictionary text this pattern was made from, e.g. "No Cap". */
  text: string;
}

/** A normalised pattern ready for insertion. */
export interface PatternSpec extends PatternRef {
  tokens: string[];
}

export interface DfaState {
  /** Readable, stable identifier: "q0", "q1", … (assigned in insertion order). */
  id: string;
  index: number;
  /** Number of tokens on the path from q0 (q0 has depth 0). */
  depth: number;
  /** Parent state in the trie, or -1 for q0. */
  parent: number;
  /** Alphabet id of the edge from `parent` into this state, or -1 for q0. */
  viaToken: number;
  /** Explicit edges (`goto`): alphabet id → state index. `null` when the state has no outgoing edge. */
  transitions: Map<number, number> | null;
  /** Failure link: the state for the longest proper suffix of this state's path that is also a prefix of some pattern. */
  failure: number;
  /** Patterns that end exactly at this state (empty when none). */
  outputs: PatternRef[];
  /** Nearest state along the failure chain that has outputs (shorter patterns that are suffixes of this path), or -1. */
  dictionaryLink: number;
  /** Member of F: `outputs` is non-empty, or a shorter pattern ends here via `dictionaryLink`. */
  accepting: boolean;
}

export interface SkippedPattern {
  entryId: string;
  text: string;
  kind: PatternKind;
  reason: string;
}

export interface DuplicatePattern {
  tokens: string[];
  stateId: string;
  entryIds: string[];
}

export interface AutomatonStats {
  /** Patterns inserted (an entry's term plus each of its alternative spellings counts separately). */
  patternCount: number;
  /** Accepting states that are the end of a pattern = distinct token sequences. */
  distinctPatternCount: number;
  stateCount: number;
  /** Explicit trie edges (`goto`). Always stateCount − 1. */
  transitionCount: number;
  failureLinkCount: number;
  /** |F|: states with at least one pattern ending on their path. */
  acceptingStateCount: number;
  /** |Σ_dict|: distinct tokens in the patterns (⊥ not counted). */
  alphabetSize: number;
  maxDepth: number;
  /** Wall-clock milliseconds the build took on this machine. */
  buildMilliseconds: number;
}

export interface BuildReport {
  entryCount: number;
  patternsByKind: Record<PatternKind, number>;
  skippedPatterns: SkippedPattern[];
  /** Token sequences claimed by more than one dictionary entry (all entry ids are kept on the accepting state). */
  duplicatePatterns: DuplicatePattern[];
}

export interface BuildOptions {
  /** Use `alternativeSpellings` as extra patterns. Default true. */
  includeAlternativeSpellings?: boolean;
  /** Use `abbreviations` as extra patterns. Default true. */
  includeAbbreviations?: boolean;
}

export interface SlangAutomaton {
  states: DfaState[];
  /** Σ_dict: token → alphabet id. */
  alphabet: ReadonlyMap<string, number>;
  /** Alphabet id → token. */
  alphabetTokens: readonly string[];
  stats: AutomatonStats;
  report: BuildReport;
}

export type TransitionType =
  /** The current state has an explicit edge for the token. */
  | "DIRECT"
  /** No edge here; one or more failure links were followed before an edge was found. */
  | "FAILURE"
  /** No edge anywhere on the failure chain (or the token is ⊥): the automaton returns to q0. */
  | "ROOT_FALLBACK";

export interface Resolution {
  next: number;
  type: TransitionType;
  /** How many failure links were followed. */
  failureHops: number;
}

export type MatchPolicy =
  /** Report every pattern occurrence, including ones contained in longer matches. */
  | "all"
  /** Default: drop an occurrence that lies fully inside a longer one; keep partially overlapping ones. */
  | "maximal";

export interface ExecutionOptions {
  matchPolicy?: MatchPolicy;
  /** Record one trace row per token. Default true. */
  trace?: boolean;
}

export type DFAStatus = "MATCH_FOUND" | "NO_MATCH" | "EMPTY_INPUT" | "INVALID_INPUT";

export interface SlangMatch {
  /** Every dictionary entry whose pattern is exactly this token sequence (usually one; several for duplicate patterns). */
  entryIds: string[];
  /** Which dictionary field and text each entry matched through. */
  sources: PatternRef[];
  /** `originalText.slice(originalStart, originalEnd)`: the user's own characters, with original casing and punctuation. */
  matchedText: string;
  /** The normalised tokens that matched. */
  normalizedPattern: string[];
  /** First and last token index, both inclusive. */
  startTokenIndex: number;
  endTokenIndex: number;
  /** Offsets into the original text (UTF-16 code units, end-exclusive; see Phase 03). */
  originalStart: number;
  originalEnd: number;
  /** The state where this pattern ends. */
  acceptingStateId: string;
}

export interface DFATraceStep {
  /** 1-based step number. */
  step: number;
  tokenIndex: number;
  token: string;
  /** False when the token is not in Σ_dict (read as the symbol ⊥). */
  inAlphabet: boolean;
  currentStateId: string;
  nextStateId: string;
  transitionType: TransitionType;
  /** States visited through failure links before the edge was found (empty unless FAILURE or a fallback after failing). */
  failurePath: string[];
  /** Whether `nextStateId` is in F. */
  isAccepting: boolean;
  /** Entries of every pattern that ends at this token. */
  acceptedEntryIds: string[];
}

export interface DFAExecutionResult {
  status: DFAStatus;
  totalTokensProcessed: number;
  totalMatches: number;
  /** Occurrences found before the match policy was applied. */
  candidateMatches: number;
  matches: SlangMatch[];
  initialStateId: string;
  finalStateId: string;
  trace: DFATraceStep[];
  warnings: string[];
  policy: MatchPolicy;
}

/** An occurrence of one pattern in the token stream, before conversion to a `SlangMatch`. */
export interface RawHit {
  startTokenIndex: number;
  endTokenIndex: number;
  /** State where the pattern ends. */
  stateIndex: number;
}
