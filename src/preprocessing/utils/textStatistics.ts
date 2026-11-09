import type { PreprocessingStatistics, SeparatorCounts, TokenDetail } from "../types.ts";

/**
 * Counts for a processed text. Character counts are UTF-16 code units (`string.length`).
 * Punctuation, whitespace and emoji counts come from the scanner (`counts`, `emojiCount`),
 * because they cannot be recovered from the tokens alone.
 */
export function getPreprocessingStatistics(
  originalText: string,
  normalizedText: string,
  tokens: readonly TokenDetail[],
  counts: SeparatorCounts,
  emojiCount: number,
): PreprocessingStatistics {
  const unique = new Set<string>();
  for (const token of tokens) unique.add(token.normalizedValue);
  return {
    originalCharacterCount: originalText.length,
    normalizedCharacterCount: normalizedText.length,
    totalTokens: tokens.length,
    uniqueTokens: unique.size,
    punctuationCount: counts.punctuation,
    whitespaceCount: counts.whitespace,
    emojiCount,
  };
}

export const EMPTY_COUNTS: SeparatorCounts = { whitespace: 0, punctuation: 0, other: 0 };
