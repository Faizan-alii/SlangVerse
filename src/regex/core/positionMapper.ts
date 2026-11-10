/**
 * Position mapping. A regex match is an offset range in `normalizedText`. This maps it back to token indexes and
 * then to the user's original text using the Phase 03 `tokenDetails`. `indexOf` on the original text is never used
 * (it would be wrong for repeated words, case changes and punctuation).
 *
 * A match must start exactly at a token start and end exactly at a token end. If it does not (an inconsistent
 * preprocessing result), the mapping reports `undefined` and the caller adds a warning instead of guessing.
 */
import type { TokenDetail } from "../../preprocessing/types.ts";

export interface TokenIndex {
  /** Token index whose normalised range starts at this offset. */
  byStart: Map<number, number>;
  /** Token index whose normalised range ends at this offset. */
  byEnd: Map<number, number>;
}

export function buildTokenIndex(tokens: readonly TokenDetail[]): TokenIndex {
  const byStart = new Map<number, number>();
  const byEnd = new Map<number, number>();
  tokens.forEach((token, index) => {
    byStart.set(token.normalizedStart, index);
    byEnd.set(token.normalizedEnd, index);
  });
  return { byStart, byEnd };
}

export interface MappedPosition {
  startTokenIndex: number;
  endTokenIndex: number;
  originalStart: number;
  originalEnd: number;
}

export function mapNormalizedRange(
  tokens: readonly TokenDetail[],
  index: TokenIndex,
  normalizedStart: number,
  normalizedEnd: number,
): MappedPosition | undefined {
  const startTokenIndex = index.byStart.get(normalizedStart);
  const endTokenIndex = index.byEnd.get(normalizedEnd);
  if (startTokenIndex === undefined || endTokenIndex === undefined || endTokenIndex < startTokenIndex) return undefined;
  const first = tokens[startTokenIndex];
  const last = tokens[endTokenIndex];
  if (!first || !last) return undefined;
  return { startTokenIndex, endTokenIndex, originalStart: first.originalStart, originalEnd: last.originalEnd };
}
