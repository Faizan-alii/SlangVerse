/**
 * Types for the SlangVerse Regex recognition engine (Phase 05).
 *
 * The engine is independent of the Phase 04 DFA: it imports nothing from `src/automata`. It reads dictionary
 * entries and the Phase 03 `PreprocessingResult`, builds one regular expression per distinct normalised pattern,
 * and returns dictionary ENTRY IDS plus positions. Definitions are never copied into the engine.
 *
 * Offset convention (same as Phase 03): zero-based UTF-16 code units, END-EXCLUSIVE.
 */

/** Which dictionary field a pattern came from. */
export type PatternKind = "term" | "alternative-spelling" | "abbreviation";

/** The part of a dictionary entry the engine needs. `SlangEntry` satisfies it; synthetic benchmark entries do too. */
export interface RegexDictionaryEntry {
  id: string;
  term: string;
  alternativeSpellings: readonly string[];
  abbreviations: readonly string[];
}

/** One dictionary text that produced (or should have produced) a pattern. */
export interface PatternSource {
  entryId: string;
  kind: PatternKind;
  /** The dictionary text as written, e.g. "No Cap". */
  text: string;
}

/** A normalised dictionary text ready for generation. */
export interface ExtractedPattern extends PatternSource {
  tokens: string[];
}

export interface SkippedPattern extends PatternSource {
  reason: string;
}

/** One registry record. Plain data: JSON-safe, never contains a RegExp object. */
export interface RegexPattern {
  /** Stable id, e.g. "rx00042". Assigned in sorted-expression order, so the same dictionary gives the same ids. */
  patternId: string;
  /** Tokens joined by single spaces, e.g. "no cap". */
  normalizedExpression: string;
  /** The standalone, escaped regular expression source for this one pattern (with Unicode word boundaries). */
  regexSource: string;
  /** Every dictionary entry that owns this exact expression (usually one; several for duplicates). */
  dictionaryEntryIds: string[];
  /** Which dictionary field and text each entry used. */
  sources: PatternSource[];
  /** False when the regex could not be compiled. The failure is kept in `error`, not hidden. */
  valid: boolean;
  error?: string;
}

export interface DuplicatePattern {
  patternId: string;
  normalizedExpression: string;
  entryIds: string[];
}

export interface CompileFailure {
  patternId: string;
  normalizedExpression: string;
  error: string;
}

export interface RegexRegistry {
  patterns: RegexPattern[];
  totalPatterns: number;
  validPatterns: number;
  invalidPatterns: number;
  /** Deterministic fingerprint of the pattern set and generator settings. Equal dictionaries give equal versions. */
  buildVersion: string;
}

export interface RegexBuildOptions {
  /** Use `alternativeSpellings` as extra patterns. Default true. */
  includeAlternativeSpellings?: boolean;
  /** Use `abbreviations` as extra patterns. Default true. */
  includeAbbreviations?: boolean;
  /** Patterns per compiled regular expression. Default {@link DEFAULT_CHUNK_SIZE}. */
  chunkSize?: number;
  /** Test hook: replaces `new RegExp(source, flags)` so compile failures can be simulated. */
  compile?: (source: string, flags: string) => RegExp;
}

export interface BuildTimings {
  extractMilliseconds: number;
  generateMilliseconds: number;
  compileMilliseconds: number;
  totalMilliseconds: number;
}

export interface RegexBuildReport {
  entryCount: number;
  patternsByKind: Record<PatternKind, number>;
  skippedPatterns: SkippedPattern[];
  duplicatePatterns: DuplicatePattern[];
  compileFailures: CompileFailure[];
  chunkSize: number;
  chunkCount: number;
  /** How many chunks failed to compile as a whole and had to be split. */
  splitChunks: number;
  warnings: string[];
  timings: BuildTimings;
}

/** A compiled group of patterns. Lives in memory only. */
export interface CompiledChunk {
  index: number;
  patternIds: string[];
  /** First tokens of the chunk's patterns. A chunk can only match if the text contains one of them, so it is skipped otherwise. */
  firstTokens: ReadonlySet<string>;
  /** The combined source (alternation, longest first). */
  source: string;
  /** Global scanner: finds the longest pattern that starts at each token start. */
  scan: RegExp;
  /** Sticky twin of `scan`, created on first use: tests "does a (shorter) pattern match at index 0 of this slice". */
  sticky: () => RegExp;
}

export interface CompiledRuntime {
  chunks: CompiledChunk[];
  /** normalizedExpression → index into `registry.patterns`. */
  byExpression: Map<string, number>;
}

export interface SlangRegexEngine {
  registry: RegexRegistry;
  report: RegexBuildReport;
  /** Not serialisable. Rebuild from the dictionary instead of storing it. */
  runtime: CompiledRuntime;
}

/** `all`: every raw match. `maximal`: drop a match fully inside a longer one (default). `non-overlapping`: greedy leftmost-longest. */
export type OverlapPolicy = "all" | "maximal" | "non-overlapping";

export interface RegexExecutionOptions {
  overlapPolicy?: OverlapPolicy;
  /** Safety cap on raw matches for one request. Default {@link DEFAULT_MAX_MATCHES}. */
  maxMatches?: number;
}

export type RegexStatus = "MATCH_FOUND" | "NO_MATCH" | "EMPTY_INPUT" | "INVALID_INPUT";

export interface RegexMatch {
  /** `originalText.slice(originalStart, originalEnd)` when positions are available, otherwise the normalised text. */
  matchedText: string;
  /** The expression that matched, e.g. "no cap". */
  normalizedPattern: string;
  patternId: string;
  dictionaryEntryIds: string[];
  sources: PatternSource[];
  /** Offsets into `PreprocessingResult.normalizedText`. */
  normalizedStart: number;
  normalizedEnd: number;
  /** First and last token index, both inclusive. */
  startTokenIndex: number;
  endTokenIndex: number;
  /** Offsets into the original text. Absent (with a warning) when the token positions could not be mapped. */
  originalStart?: number;
  originalEnd?: number;
}

export interface RegexExecutionResult {
  status: RegexStatus;
  totalTokensProcessed: number;
  /** Matches after overlap resolution. */
  totalMatches: number;
  matches: RegexMatch[];
  /** Every occurrence before overlap resolution, in order. Phase 06 can apply its own policy to these. */
  rawMatches: RegexMatch[];
  overlapPolicy: OverlapPolicy;
  /** Valid patterns that were run against the text. */
  totalPatternsChecked: number;
  /** Distinct patterns with at least one raw occurrence. */
  totalPatternsMatched: number;
  warnings: string[];
  executionMilliseconds: number;
}

export interface ValidationIssue {
  check: string;
  message: string;
}

export interface ValidationCheck {
  name: string;
  passed: boolean;
  detail: string;
}

export interface RegexValidationReport {
  valid: boolean;
  checks: ValidationCheck[];
  issues: ValidationIssue[];
}

export const DEFAULT_CHUNK_SIZE = 256;
export const DEFAULT_MAX_MATCHES = 100_000;
