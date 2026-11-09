/**
 * The preprocessing pipeline. Pure and synchronous: same input → same output, no global state,
 * and the input string is never modified.
 *
 *   1. validate        (validateInput: type, length, blank)        → INVALID_INPUT / EMPTY_INPUT, never throws
 *   2. preserve        (originalText = input, untouched)
 *   3. Unicode         (normalizeUnicode: NFC → unicodeNormalizedText)
 *   4. scan            (scanText: words, emoji and separators, as exact ranges in the ORIGINAL text)
 *   5. tokenise        (per word: NFC → apostrophes → lowercase → optional repeat collapsing)
 *   6. positions       (original range from the scan; normalised range from joining with single spaces)
 *   7. statistics + warnings
 *
 * Case, whitespace and punctuation handling are applied per token inside steps 4–5, which is why
 * `normalizedText` is the tokens joined by one space. See docs/TEXT_PREPROCESSING.md.
 */
import type { PreprocessingOptions, PreprocessingResult } from "../types.ts";
import { normalizeUnicode } from "../core/unicodeNormalizer.ts";
import { scanText } from "../core/punctuationProcessor.ts";
import { buildTokenDetails } from "../core/textTokenizer.ts";
import { countWhitespace } from "../core/whitespaceNormalizer.ts";
import { EMPTY_COUNTS, getPreprocessingStatistics } from "../utils/textStatistics.ts";
import { hasUnpairedSurrogate, validateInput } from "../utils/preprocessingValidator.ts";

function emptyResult(originalText: string, status: PreprocessingResult["status"], warnings: string[]): PreprocessingResult {
  const counts = status === "EMPTY_INPUT" ? { ...EMPTY_COUNTS, whitespace: countWhitespace(originalText) } : EMPTY_COUNTS;
  return {
    originalText,
    unicodeNormalizedText: status === "EMPTY_INPUT" ? normalizeUnicode(originalText) : "",
    normalizedText: "",
    tokens: [],
    tokenDetails: [],
    emojis: [],
    statistics: getPreprocessingStatistics(originalText, "", [], counts, 0),
    status,
    warnings,
  };
}

export function preprocessText(input: string, options: PreprocessingOptions = {}): PreprocessingResult {
  const validation = validateInput(input);
  if (validation.kind === "invalid") return emptyResult("", "INVALID_INPUT", [validation.reason]);
  const originalText = validation.text;
  if (validation.kind === "empty") return emptyResult(originalText, "EMPTY_INPUT", ["Input is empty or contains only whitespace."]);

  const unicodeNormalizedText = normalizeUnicode(originalText);
  const { words, emojis, counts } = scanText(originalText);
  const tokenDetails = buildTokenDetails(originalText, words, { collapseRepeats: options.collapseRepeats, maxRepeat: options.maxRepeat });
  const tokens = tokenDetails.map((t) => t.normalizedValue);
  const normalizedText = tokens.join(" ");

  const warnings: string[] = [];
  if (unicodeNormalizedText !== originalText) {
    warnings.push("The text was not in standard Unicode (NFC) form. Token positions still refer to your original text.");
  }
  if (counts.other > 0) {
    warnings.push(`Found ${counts.other} invisible or control ${counts.other === 1 ? "character" : "characters"}; ${counts.other === 1 ? "it was" : "they were"} treated as ${counts.other === 1 ? "a separator" : "separators"}.`);
  }
  if (hasUnpairedSurrogate(originalText)) warnings.push("The text contains a broken (unpaired) Unicode surrogate, which was treated as a separator.");
  if (tokens.length === 0) warnings.push("No word tokens were found (only punctuation, symbols or emoji).");
  if (options.collapseRepeats) {
    const changed = tokenDetails.filter((t) => t.normalizedValue.length !== t.value.length || t.normalizedValue !== t.value.toLowerCase()).length;
    if (changed > 0) warnings.push("Repeated-character collapsing is on, so some normalised tokens differ from the typed spelling.");
  }

  return {
    originalText,
    unicodeNormalizedText,
    normalizedText,
    tokens,
    tokenDetails,
    emojis: emojis.map((e) => ({ value: originalText.slice(e.start, e.end), originalStart: e.start, originalEnd: e.end, afterTokenIndex: e.wordsBefore - 1 })),
    statistics: getPreprocessingStatistics(originalText, normalizedText, tokenDetails, counts, emojis.length),
    status: "SUCCESS",
    warnings,
  };
}
