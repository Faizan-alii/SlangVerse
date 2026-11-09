/**
 * Position mapping.
 *
 * All offsets in this engine are UTF-16 code units (JavaScript's native string indexing), end-exclusive.
 * That is exactly what `slice`, `substring` and React text ranges use, so highlighting with these offsets
 * is correct in JavaScript. Things that count differently:
 *   - code points: an emoji like 🔥 is 2 code units but 1 code point
 *   - graphemes (what a user sees as one character): 👨‍👩‍👧 is 8 code units, 5 code points, 1 grapheme
 * Use the converters below when handing offsets to something that counts in those units.
 */
import type { PreprocessingResult, TokenDetail } from "../types.ts";

/** Number of code points before `offset` (a UTF-16 offset) in `text`. */
export function utf16ToCodePointOffset(text: string, offset: number): number {
  const end = Math.max(0, Math.min(offset, text.length));
  let count = 0;
  for (let i = 0; i < end; i++) {
    const code = text.charCodeAt(i);
    // Count a surrogate pair once: skip the low surrogate that follows a high surrogate.
    if (code >= 0xdc00 && code <= 0xdfff && i > 0) {
      const prev = text.charCodeAt(i - 1);
      if (prev >= 0xd800 && prev <= 0xdbff) continue;
    }
    count++;
  }
  return count;
}

/**
 * Number of grapheme clusters before `offset` (a UTF-16 offset) in `text`, using `Intl.Segmenter`.
 * If the offset falls inside a grapheme, the partial grapheme counts as one. Falls back to code points
 * where `Intl.Segmenter` is unavailable.
 */
export function utf16ToGraphemeOffset(text: string, offset: number): number {
  const end = Math.max(0, Math.min(offset, text.length));
  if (typeof Intl === "undefined" || typeof Intl.Segmenter !== "function") return utf16ToCodePointOffset(text, end);
  let count = 0;
  for (const _ of new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text.slice(0, end))) count++;
  return count;
}

export interface OriginalSpan {
  start: number;
  end: number;
  /** `originalText.slice(start, end)`: the exact original characters, including any punctuation between the tokens. */
  text: string;
}

/**
 * Original range covered by tokens `first`..`last` (inclusive). For the multi-word "No Cap" in
 * "Bro, No Cap!" this returns the span of `No Cap` (start 5, end 11), ready for highlighting.
 * Returns null for an invalid index range.
 */
export function getTokenSpan(result: Pick<PreprocessingResult, "originalText" | "tokenDetails">, first: number, last: number): OriginalSpan | null {
  const { tokenDetails, originalText } = result;
  if (!Number.isInteger(first) || !Number.isInteger(last) || first < 0 || last < first || last >= tokenDetails.length) return null;
  const start = tokenDetails[first]!.originalStart;
  const end = tokenDetails[last]!.originalEnd;
  return { start, end, text: originalText.slice(start, end) };
}

/** True if every token's recorded range really contains its `value` (used in tests and debugging). */
export function tokenPositionsAreConsistent(originalText: string, tokens: TokenDetail[]): boolean {
  return tokens.every((t) => originalText.slice(t.originalStart, t.originalEnd) === t.value);
}
