/**
 * Types for the SlangVerse Translation Engine (Phase 06).
 *
 * The engine is the integration layer: it runs the Phase 04 DFA and the Phase 05 Regex engine on one Phase 03
 * `PreprocessingResult`, reconciles their matches, looks meanings up in the Phase 02 dictionary, and rewrites the
 * original text by position. It contains no recognition code of its own and no AI.
 *
 * Offsets are zero-based UTF-16 code units, end-exclusive (the Phase 03 convention).
 */
import type { DFAExecutionResult, SlangAutomaton } from "../automata/dfa";
import type { CategoryId, EntryStatus, Offensiveness, PartOfSpeech, SlangSense } from "../data/slang/slang.types";
import type { PreprocessingResult } from "../preprocessing";
import type { RegexExecutionResult, SlangRegexEngine } from "../regex";

/** Which engines recognised an occurrence. */
export type RecognitionSource = "DFA_ONLY" | "REGEX_ONLY" | "BOTH";
export type EngineName = "DFA" | "REGEX";

/** The part of a dictionary entry the translator reads. `SlangEntry` satisfies it. */
export interface TranslationEntry {
  id: string;
  term: string;
  normalizedTerm: string;
  meaning: string;
  senses: SlangSense[];
  category: CategoryId;
  partOfSpeech: PartOfSpeech;
  status: EntryStatus;
  offensiveness: Offensiveness;
  popularity?: "very-common" | "common" | "niche";
}

export interface TranslationDictionary {
  byId: ReadonlyMap<string, TranslationEntry>;
  entries: ReadonlyArray<{ id: string; term: string; alternativeSpellings: readonly string[]; abbreviations: readonly string[] }>;
}

/** One occurrence reported by one engine, in a common shape. */
export interface RecognizedSpan {
  engine: EngineName;
  entryIds: string[];
  /** Normalised tokens joined by single spaces, e.g. "no cap". */
  normalizedPattern: string;
  startTokenIndex: number;
  endTokenIndex: number;
  originalStart: number;
  originalEnd: number;
  matchedText: string;
  /** Engine-specific reference: the DFA's accepting state, or the Regex pattern id. */
  reference: string;
}

export type EngineRunStatus = "OK" | "FAILED";

export interface EngineRun {
  engine: EngineName;
  status: EngineRunStatus;
  /** The engine's own status (MATCH_FOUND, NO_MATCH, …), or "ERROR" when it threw. */
  engineStatus: string;
  spans: RecognizedSpan[];
  warnings: string[];
  error?: string;
  milliseconds: number;
}

export interface RecognitionOutcome {
  dfa: EngineRun;
  regex: EngineRun;
}

/** The two engines as functions of a preprocessing result. Replaceable in tests. */
export interface RecognitionEngines {
  dfa: (input: PreprocessingResult) => DFAExecutionResult;
  regex: (input: PreprocessingResult) => RegexExecutionResult;
}

/** One occurrence after combining the engines. Still has no meaning attached. */
export interface ReconciledMatch {
  matchId: string;
  normalizedPattern: string;
  matchedText: string;
  dictionaryEntryIds: string[];
  startTokenIndex: number;
  endTokenIndex: number;
  originalStart: number;
  originalEnd: number;
  recognitionSource: RecognitionSource;
  dfaReference?: string;
  regexPatternId?: string;
}

export interface MeaningOption {
  entryId: string;
  term: string;
  /** The dictionary's own wording for this sense. */
  meaning: string;
  /** Short replacement text derived from `meaning` (see textReplacement.ts). */
  replacement: string;
  /** Dictionary context label for this sense, when it has one. */
  context?: string;
  isPrimary: boolean;
}

export interface ResolvedSlangMatch extends ReconciledMatch {
  /** The entry the replacement came from. */
  primaryEntryId: string;
  /** null when the dictionary entry no longer exists. */
  category: CategoryId | null;
  entryStatus: EntryStatus | null;
  /** Every sense of every entry that owns this expression, primary first. */
  meanings: MeaningOption[];
  selectedMeaning: MeaningOption;
  /** True when more than one meaning exists (several senses, or several entries share the expression). */
  isAmbiguous: boolean;
  /** Entry ids that no longer exist in the dictionary. */
  unresolvedEntryIds: string[];
  /** The text that replaced the span (case adjusted), or null when the span was left unchanged. */
  replacementText: string | null;
  /** Why the span was left unchanged, when it was. */
  unchangedReason?: string;
  /** Position of the replacement inside `translatedText` (only when replaced). */
  translatedStart?: number;
  translatedEnd?: number;
}

export type SuppressedReason = "contained" | "overlaps";

export interface SuppressedMatch {
  match: ReconciledMatch;
  reason: SuppressedReason;
  /** The selected match that took precedence. */
  winnerMatchId: string;
}

export type OverlapPolicyName = "longest-first" | "leftmost-longest";

export interface TranslationOptions {
  overlapPolicy?: OverlapPolicyName;
  /** Replace spans with the derived text. Default true. When false, matches are reported and the text is unchanged. */
  replace?: boolean;
  /** Test hook: replaces the production engines. */
  engines?: RecognitionEngines;
}

export type TranslationStatus = "TRANSLATED" | "NO_SLANG_FOUND" | "EMPTY_INPUT" | "PARTIAL" | "FAILED";

export interface EngineSummary {
  status: EngineRunStatus;
  engineStatus: string;
  matches: number;
  error?: string;
}

export interface AgreementSummary {
  both: number;
  dfaOnly: number;
  regexOnly: number;
}

export interface ProcessingSummary {
  totalTokens: number;
  /** Selected occurrences (the ones used for translation). */
  totalMatches: number;
  /** Occurrences reported by the DFA / by the Regex engine before reconciliation. */
  dfaMatches: number;
  regexMatches: number;
  /** Reconciled occurrences before overlap resolution. */
  reconciledMatches: number;
  confirmedByBoth: number;
  suppressedMatches: number;
  /** Selected occurrences whose text was actually replaced. */
  replacedMatches: number;
  ambiguousMatches: number;
}

export interface TranslationResult {
  status: TranslationStatus;
  originalText: string;
  translatedText: string;
  /** Selected, resolved occurrences in text order. */
  matches: ResolvedSlangMatch[];
  /** Reconciled occurrences dropped by overlap resolution (kept for debugging). */
  suppressedMatches: SuppressedMatch[];
  totalSlangOccurrences: number;
  dfaStatus: string;
  regexStatus: string;
  engines: { dfa: EngineSummary; regex: EngineSummary };
  agreement: AgreementSummary;
  overlapPolicy: OverlapPolicyName;
  warnings: string[];
  processingSummary: ProcessingSummary;
  /** The Phase 03 result both engines ran on, so the UI does not preprocess again. */
  preprocessing: PreprocessingResult;
  /** Wall-clock milliseconds measured around each stage. */
  timings: { preprocessMilliseconds: number; recognitionMilliseconds: number; totalMilliseconds: number };
}

export interface ValidationProblem {
  check: string;
  message: string;
}

export interface TranslationValidationReport {
  valid: boolean;
  problems: ValidationProblem[];
}

export interface TranslatorEngines {
  automaton: SlangAutomaton;
  regex: SlangRegexEngine;
}
