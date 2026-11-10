/**
 * Pattern normalisation. This is the Phase 03 dictionary normaliser, not a new one, so a dictionary pattern and the
 * same words typed by a user always produce identical tokens (hyphen = space, lowercase, NFC, ASCII apostrophe).
 */
import { normalizeDictionaryTerm } from "../../preprocessing/core/textTokenizer.ts";

/** Normalised tokens of a dictionary text. Empty when the text has no word tokens (e.g. emoji only). */
export function normalizePatternTokens(text: string): string[] {
  return typeof text === "string" ? normalizeDictionaryTerm(text) : [];
}

/** `["no","cap"]` → `"no cap"`: the same form as `PreprocessingResult.normalizedText`. */
export function toExpression(tokens: readonly string[]): string {
  return tokens.join(" ");
}
