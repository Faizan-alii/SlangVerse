/**
 * The public Translation service. Free of React and of Vite-only code, so scripts and tests can use it directly.
 *
 *   createTranslator(dictionary, options)   bind the cached DFA and Regex engines to a dictionary (built once)
 *   translator.translate(text)              preprocess, recognise, reconcile, resolve, rewrite, validate
 *   translator.translatePreprocessed(pre)   the same, for a Phase 03 result the caller already has
 *   translateText(text, dictionary)         one-shot helper (still uses the cached engines)
 *
 * Pipeline (each stage is its own module in core/):
 *   preprocess → recognise (DFA + Regex) → reconcile → resolve overlaps → resolve meanings → transform → validate
 *
 * Status:  EMPTY_INPUT   blank input
 *          FAILED        invalid input, both engines failed, or the result failed validation (text left unchanged)
 *          PARTIAL       exactly one engine failed; results come from the other and are marked incomplete
 *          NO_SLANG_FOUND  both engines ran and nothing in the text was replaced
 *          TRANSLATED    both engines ran and at least one span was replaced
 */
import { getSlangDFA } from "../../automata/dfa/index.ts";
import { getRegexEngine } from "../../regex/index.ts";
import { preprocessText } from "../../preprocessing/services/preprocessingService.ts";
import type { PreprocessingResult } from "../../preprocessing/types.ts";
import { createRecognitionEngines, runRecognition } from "../core/recognitionCoordinator.ts";
import { reconcileMatches } from "../core/matchReconciler.ts";
import { resolveTranslationOverlaps } from "../core/overlapResolver.ts";
import { resolveMeaning } from "../core/meaningResolver.ts";
import { transformSentence } from "../core/sentenceTransformer.ts";
import { validateTranslation } from "../core/translationValidator.ts";
import { buildProcessingSummary, EMPTY_SUMMARY, summarizeEngine } from "../utils/translationStatistics.ts";
import type {
  EngineRun,
  OverlapPolicyName,
  RecognitionEngines,
  RecognitionOutcome,
  TranslationDictionary,
  TranslationOptions,
  TranslationResult,
  TranslationStatus,
} from "../types.ts";

/** What the translator needs from a dictionary: entry lookup plus the fields the two engines build from. */
export type TranslatorDictionary = TranslationDictionary;

export interface Translator {
  translate(text: string, options?: TranslationOptions): TranslationResult;
  translatePreprocessed(input: PreprocessingResult, options?: TranslationOptions): TranslationResult;
}

const idleRun = (engine: "DFA" | "REGEX", engineStatus: string): EngineRun => ({ engine, status: "OK", engineStatus, spans: [], warnings: [], milliseconds: 0 });

function shell(input: PreprocessingResult, status: TranslationStatus, policy: OverlapPolicyName, warnings: string[], dfa: EngineRun, regex: EngineRun, started: number, preprocessMs: number): TranslationResult {
  return {
    status,
    originalText: input.originalText,
    translatedText: input.originalText,
    matches: [],
    suppressedMatches: [],
    totalSlangOccurrences: 0,
    dfaStatus: dfa.engineStatus,
    regexStatus: regex.engineStatus,
    engines: { dfa: summarizeEngine(dfa), regex: summarizeEngine(regex) },
    agreement: { both: 0, dfaOnly: 0, regexOnly: 0 },
    overlapPolicy: policy,
    warnings,
    processingSummary: { ...EMPTY_SUMMARY, totalTokens: input.tokens.length },
    preprocessing: input,
    timings: { preprocessMilliseconds: preprocessMs, recognitionMilliseconds: 0, totalMilliseconds: performance.now() - started },
  };
}

function translateWith(
  input: PreprocessingResult,
  dictionary: TranslationDictionary,
  engines: RecognitionEngines,
  options: TranslationOptions,
  started: number,
  preprocessMs: number,
): TranslationResult {
  const policy = options.overlapPolicy ?? "longest-first";
  const notRun = (status: string) => idleRun("DFA", status);

  if (input.status === "INVALID_INPUT") return shell(input, "FAILED", policy, [...input.warnings], notRun("NOT_RUN"), idleRun("REGEX", "NOT_RUN"), started, preprocessMs);
  if (input.status === "EMPTY_INPUT") return shell(input, "EMPTY_INPUT", policy, ["Input is empty or contains only whitespace."], notRun("NOT_RUN"), idleRun("REGEX", "NOT_RUN"), started, preprocessMs);
  if (input.tokens.length === 0) return shell(input, "NO_SLANG_FOUND", policy, ["The text has no words to translate.", ...input.warnings], notRun("NOT_RUN"), idleRun("REGEX", "NOT_RUN"), started, preprocessMs);

  const recognitionStart = performance.now();
  const outcome: RecognitionOutcome = runRecognition(input, engines);
  const recognitionMs = performance.now() - recognitionStart;
  const warnings: string[] = [];

  for (const run of [outcome.dfa, outcome.regex]) {
    if (run.status === "FAILED") warnings.push(`The ${run.engine === "DFA" ? "DFA" : "Regex"} engine failed (${run.error ?? run.engineStatus}). Recognition is incomplete.`);
    for (const w of run.warnings) warnings.push(`${run.engine === "DFA" ? "DFA" : "Regex"}: ${w}`);
  }

  if (outcome.dfa.status === "FAILED" && outcome.regex.status === "FAILED") {
    const failed = shell(input, "FAILED", policy, [...warnings, "Both recognition engines failed, so nothing was translated."], outcome.dfa, outcome.regex, started, preprocessMs);
    failed.timings.recognitionMilliseconds = recognitionMs;
    return failed;
  }

  try {
    const reconciliation = reconcileMatches(outcome);
    warnings.push(...reconciliation.warnings);
    const { selected, suppressed } = resolveTranslationOverlaps(reconciliation.matches, policy);

    const resolved = selected.map((m) => resolveMeaning(m, dictionary, input.originalText));
    for (const r of resolved) warnings.push(...r.warnings);
    const resolvedMatches = resolved.map((r) => r.match);

    const transformation =
      options.replace === false
        ? { translatedText: input.originalText, matches: resolvedMatches.map((m) => ({ ...m, replacementText: null as string | null })), replaced: 0 }
        : transformSentence(input.originalText, resolvedMatches);

    const partial = outcome.dfa.status === "FAILED" || outcome.regex.status === "FAILED";
    const status: TranslationStatus = partial ? "PARTIAL" : transformation.replaced > 0 ? "TRANSLATED" : "NO_SLANG_FOUND";

    const result: TranslationResult = {
      status,
      originalText: input.originalText,
      translatedText: transformation.translatedText,
      matches: transformation.matches,
      suppressedMatches: suppressed,
      totalSlangOccurrences: transformation.matches.length,
      dfaStatus: outcome.dfa.engineStatus,
      regexStatus: outcome.regex.engineStatus,
      engines: { dfa: summarizeEngine(outcome.dfa), regex: summarizeEngine(outcome.regex) },
      agreement: reconciliation.agreement,
      overlapPolicy: policy,
      warnings,
      processingSummary: buildProcessingSummary({
        totalTokens: input.tokens.length,
        dfa: outcome.dfa,
        regex: outcome.regex,
        reconciled: reconciliation.matches,
        selected: transformation.matches,
        suppressed,
        agreement: reconciliation.agreement,
      }),
      preprocessing: input,
      timings: { preprocessMilliseconds: preprocessMs, recognitionMilliseconds: recognitionMs, totalMilliseconds: performance.now() - started },
    };

    const validation = validateTranslation(result, input.originalText);
    if (!validation.valid) {
      const failed = shell(input, "FAILED", policy, [...warnings, "The translation failed validation and was discarded; the text is unchanged.", ...validation.problems.map((p) => `${p.check}: ${p.message}`)], outcome.dfa, outcome.regex, started, preprocessMs);
      failed.timings.recognitionMilliseconds = recognitionMs;
      return failed;
    }
    return result;
  } catch (error) {
    const failed = shell(input, "FAILED", policy, [...warnings, `Translation failed: ${error instanceof Error ? error.message : String(error)}`], outcome.dfa, outcome.regex, started, preprocessMs);
    failed.timings.recognitionMilliseconds = recognitionMs;
    return failed;
  }
}

/** Binds the cached DFA and Regex engines for `dictionary`. They are built once and reused for every sentence. */
export function createTranslator(
  dictionary: TranslationDictionary,
  defaults: TranslationOptions = {},
): Translator {
  // Built lazily on first use so a translator created with test engines never builds the real ones.
  let production: RecognitionEngines | null = null;
  const enginesFor = (options: TranslationOptions): RecognitionEngines => {
    const custom = options.engines ?? defaults.engines;
    if (custom) return custom;
    production ??= createRecognitionEngines(getSlangDFA(dictionary), getRegexEngine(dictionary));
    return production;
  };

  const run = (input: PreprocessingResult, options: TranslationOptions, started: number, preprocessMs: number) => {
    const merged = { ...defaults, ...options };
    return translateWith(input, dictionary, enginesFor(merged), merged, started, preprocessMs);
  };

  return {
    translate(text, options = {}) {
      const started = performance.now();
      const input = preprocessText(text);
      return run(input, options, started, performance.now() - started);
    },
    translatePreprocessed(input, options = {}) {
      return run(input, options, performance.now(), 0);
    },
  };
}

/** One-shot helper. The engines are still the cached ones for this dictionary. */
export function translateText(text: string, dictionary: TranslationDictionary, options?: TranslationOptions): TranslationResult {
  return createTranslator(dictionary).translate(text, options);
}
