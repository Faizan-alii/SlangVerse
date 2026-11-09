/**
 * SlangVerse text preprocessing engine (Phase 03). Framework-free: nothing here imports React.
 *
 * Typical use:
 *   const result = preprocessText(userInput);
 *   result.tokens;       // normalised words, e.g. ["no", "cap", "bro"]
 *   result.tokenDetails; // the same tokens with exact positions in result.originalText
 */
export { preprocessText } from "./services/preprocessingService.ts";
export { normalizeUnicode, foldDiacritics } from "./core/unicodeNormalizer.ts";
export { normalizeCase } from "./core/caseNormalizer.ts";
export { normalizeWhitespace } from "./core/whitespaceNormalizer.ts";
export { normalizeApostrophes, scanText, stripPunctuation } from "./core/punctuationProcessor.ts";
export { collapseRepeatedCharacters } from "./core/creativeSpelling.ts";
export { tokenizeText, normalizeToken, normalizeTokenValues, normalizeDictionaryTerm } from "./core/textTokenizer.ts";
export { getTokenSpan, utf16ToCodePointOffset, utf16ToGraphemeOffset } from "./core/positionMapper.ts";
export { getPreprocessingStatistics } from "./utils/textStatistics.ts";
export { validateInput, MAX_INPUT_LENGTH } from "./utils/preprocessingValidator.ts";
export type {
  EmojiDetail,
  PreprocessingOptions,
  PreprocessingResult,
  PreprocessingStatistics,
  PreprocessingStatus,
  TokenDetail,
} from "./types.ts";
