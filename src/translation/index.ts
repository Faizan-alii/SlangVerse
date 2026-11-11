/**
 * SlangVerse Translation Engine (Phase 06): the integration layer over the dictionary, preprocessing, DFA and
 * Regex engines. Dictionary-driven and deterministic; no AI and no network.
 *
 * Typical use:
 *   const translator = createTranslator(dictionary);        // engines are built once and cached
 *   const result = translator.translate("No cap, bro!");    // result.translatedText, result.matches[i].recognitionSource
 */
export { createTranslator, translateText } from "./services/translationService.ts";
export type { Translator, TranslatorDictionary } from "./services/translationService.ts";
export { validateTranslation } from "./core/translationValidator.ts";
export { resolveTranslationOverlaps } from "./core/overlapResolver.ts";
export { reconcileMatches } from "./core/matchReconciler.ts";
export { resolveMeaning } from "./core/meaningResolver.ts";
export { runRecognition, createRecognitionEngines } from "./core/recognitionCoordinator.ts";
export { transformSentence } from "./core/sentenceTransformer.ts";
export { deriveReplacement, applyCase, rewriteByPosition } from "./utils/textReplacement.ts";
export { matchIdentity } from "./utils/matchIdentity.ts";
export type {
  AgreementSummary,
  EngineRun,
  EngineSummary,
  MeaningOption,
  OverlapPolicyName,
  ProcessingSummary,
  ReconciledMatch,
  RecognitionEngines,
  RecognitionOutcome,
  RecognitionSource,
  RecognizedSpan,
  ResolvedSlangMatch,
  SuppressedMatch,
  TranslationDictionary,
  TranslationEntry,
  TranslationOptions,
  TranslationResult,
  TranslationStatus,
  TranslationValidationReport,
} from "./types.ts";
