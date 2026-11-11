/**
 * Sentence transformation: rewrites the ORIGINAL text by position. Only selected slang spans change; everything
 * between them (words, punctuation, spacing, newlines, emoji) is copied exactly. The input string is never modified.
 *
 * Matches left unchanged (unknown entry, offensive, no usable meaning) keep their original text.
 */
import type { ResolvedSlangMatch } from "../types.ts";
import { rewriteByPosition, type Replacement } from "../utils/textReplacement.ts";

export interface Transformation {
  translatedText: string;
  /** The matches with `translatedStart` / `translatedEnd` filled in for replaced spans. */
  matches: ResolvedSlangMatch[];
  replaced: number;
}

export function transformSentence(originalText: string, matches: readonly ResolvedSlangMatch[]): Transformation {
  const ordered = [...matches].sort((a, b) => a.originalStart - b.originalStart);
  const replacements: Replacement[] = [];
  const replacedIndexes: number[] = [];
  ordered.forEach((m, index) => {
    if (m.replacementText === null) return;
    replacements.push({ start: m.originalStart, end: m.originalEnd, text: m.replacementText });
    replacedIndexes.push(index);
  });

  const { text, placed } = rewriteByPosition(originalText, replacements);
  const result = ordered.map((m) => ({ ...m }));
  replacedIndexes.forEach((matchIndex, i) => {
    result[matchIndex]!.translatedStart = placed[i]!.start;
    result[matchIndex]!.translatedEnd = placed[i]!.end;
  });
  return { translatedText: text, matches: result, replaced: replacements.length };
}
