/**
 * Types for the Phase 03 text preprocessing engine.
 *
 * Offset convention (everywhere): zero-based UTF-16 code-unit offsets into `originalText`,
 * END-EXCLUSIVE, i.e. `originalText.slice(originalStart, originalEnd)` is the exact original text.
 * These are the same offsets JavaScript's `String.prototype.slice` and `.length` use.
 * See positionMapper.ts for converting to code-point or grapheme offsets.
 */

export type PreprocessingStatus = "SUCCESS" | "EMPTY_INPUT" | "INVALID_INPUT";

export interface TokenDetail {
  /** Exact slice of the original text, with its original capitalisation, punctuation inside the word and apostrophe style. */
  value: string;
  /** Matching form: NFC, ASCII apostrophes, lowercase. */
  normalizedValue: string;
  /** Zero-based position in the token sequence. */
  tokenIndex: number;
  /** Offsets into `originalText` (UTF-16, end-exclusive). */
  originalStart: number;
  originalEnd: number;
  /** Offsets into `normalizedText` (UTF-16, end-exclusive). */
  normalizedStart: number;
  normalizedEnd: number;
}

export interface EmojiDetail {
  /** The emoji exactly as written (may be several code points: flags, ZWJ sequences, skin tones). */
  value: string;
  originalStart: number;
  originalEnd: number;
  /** Index of the closest token before this emoji, or -1 if it comes before the first token. */
  afterTokenIndex: number;
}

export interface PreprocessingStatistics {
  /** `originalText.length` in UTF-16 code units. */
  originalCharacterCount: number;
  /** `normalizedText.length` in UTF-16 code units. */
  normalizedCharacterCount: number;
  totalTokens: number;
  /** Distinct `normalizedValue`s. */
  uniqueTokens: number;
  /** Punctuation and symbol characters that separate or surround tokens. Apostrophes inside a token ("don't") are not counted. */
  punctuationCount: number;
  /** Whitespace characters in the original text (spaces, tabs, newlines, Unicode spaces). */
  whitespaceCount: number;
  /** Emoji sequences (a flag or family emoji counts once). */
  emojiCount: number;
}

export interface PreprocessingResult {
  /** The exact input, never modified. Empty string only if the input was not a string. */
  originalText: string;
  /** Input after Unicode NFC normalisation only. Token offsets do NOT refer to this text. */
  unicodeNormalizedText: string;
  /** Matching representation: normalised tokens joined by single spaces. */
  normalizedText: string;
  /** Shortcut for `tokenDetails.map(t => t.normalizedValue)`. This is what the DFA phase consumes. */
  tokens: string[];
  tokenDetails: TokenDetail[];
  emojis: EmojiDetail[];
  statistics: PreprocessingStatistics;
  status: PreprocessingStatus;
  warnings: string[];
}

export interface PreprocessingOptions {
  /**
   * Opt-in: collapse runs of the same character longer than `maxRun` in `normalizedValue`
   * ("goooood" → "good" with maxRun 2). Off by default because repeated letters are often meaningful.
   */
  collapseRepeats?: boolean;
  /** Longest run kept when `collapseRepeats` is on. Default 2. */
  maxRepeat?: number;
}

/** A half-open character range inside a string. */
export interface Span {
  start: number;
  end: number;
}

export interface EmojiSpan extends Span {
  /** Number of word tokens that came before this emoji in the scan. */
  wordsBefore: number;
}

/** Counts of separator characters seen while scanning, by kind. */
export interface SeparatorCounts {
  whitespace: number;
  punctuation: number;
  /** Control, invisible/format and unpaired-surrogate characters. Treated as separators. */
  other: number;
}

export interface ScanResult {
  words: Span[];
  emojis: EmojiSpan[];
  counts: SeparatorCounts;
}
