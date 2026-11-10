/**
 * SlangVerse Regex engine (Phase 05): a dictionary-driven recognition engine built on JavaScript regular expressions.
 * Independent of the Phase 04 DFA (neither imports the other).
 *
 * Typical use:
 *   const engine = getRegexEngine(dictionary);            // built once, cached
 *   const pre = preprocessText(userInput);                // Phase 03
 *   const run = executeSlangRegex(pre, engine);           // run.matches[i].dictionaryEntryIds → dictionary.byId
 */
export { buildRegexEngine, getRegexEngine, rebuildRegexEngine, clearRegexEngineCache, regexEngineCacheSize, serializeRegistry } from "./services/regexRegistryService.ts";
export { executeSlangRegex, recognizeSlangRegex } from "./services/regexRecognitionService.ts";
export { validateRegexRegistry, validateRegexResult } from "./core/regexValidator.ts";
export type { ValidateRegistryOptions } from "./core/regexValidator.ts";
export { resolveOverlaps } from "./core/overlapResolver.ts";
export { escapeRegexLiteral, buildPatternSource } from "./core/regexEscaper.ts";
export { summarizeRegistry } from "./utils/regexStatistics.ts";
export type { RegistrySummary } from "./utils/regexStatistics.ts";
export { DEFAULT_CHUNK_SIZE, DEFAULT_MAX_MATCHES } from "./types.ts";
export type {
  CompileFailure,
  OverlapPolicy,
  PatternKind,
  PatternSource,
  RegexBuildOptions,
  RegexBuildReport,
  RegexDictionaryEntry,
  RegexExecutionOptions,
  RegexExecutionResult,
  RegexMatch,
  RegexPattern,
  RegexRegistry,
  RegexStatus,
  RegexValidationReport,
  SlangRegexEngine,
} from "./types.ts";
