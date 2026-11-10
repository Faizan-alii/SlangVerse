/**
 * Recognition service: runs a built engine on a Phase 03 `PreprocessingResult`.
 *
 *   executeSlangRegex(result, engine, options)   execute (never throws; bad input returns INVALID_INPUT)
 *   recognizeSlangRegex(text, engine, options)   preprocess + execute
 *
 * The result lists dictionary ENTRY IDS and positions. It carries no translation and no DFA data.
 */
import { preprocessText } from "../../preprocessing/services/preprocessingService.ts";
import type { PreprocessingResult } from "../../preprocessing/types.ts";
import { collectMatches } from "../core/matchCollector.ts";
import { resolveOverlaps } from "../core/overlapResolver.ts";
import { buildTokenIndex } from "../core/positionMapper.ts";
import { runChunks } from "../core/regexExecutor.ts";
import { DEFAULT_MAX_MATCHES, type OverlapPolicy, type RegexExecutionOptions, type RegexExecutionResult, type RegexStatus, type SlangRegexEngine } from "../types.ts";

function emptyResult(status: RegexStatus, policy: OverlapPolicy, warnings: string[], tokens = 0, patternsChecked = 0): RegexExecutionResult {
  return {
    status,
    totalTokensProcessed: tokens,
    totalMatches: 0,
    matches: [],
    rawMatches: [],
    overlapPolicy: policy,
    totalPatternsChecked: patternsChecked,
    totalPatternsMatched: 0,
    warnings,
    executionMilliseconds: 0,
  };
}

/** Checks the parts of a preprocessing result the engine relies on. Returns a problem description, or null. */
function describeInputProblem(input: unknown): string | null {
  if (typeof input !== "object" || input === null) return "Input is not a preprocessing result.";
  const r = input as Partial<PreprocessingResult>;
  if (typeof r.originalText !== "string" || typeof r.normalizedText !== "string") return "Input has no text.";
  if (!Array.isArray(r.tokens) || !Array.isArray(r.tokenDetails)) return "Input has no tokens.";
  if (r.tokens.length !== r.tokenDetails.length) return "Token list and token details disagree.";
  if (r.tokens.join(" ") !== r.normalizedText) return "Normalised text is not the tokens joined by single spaces.";
  return null;
}

function isEngine(engine: unknown): engine is SlangRegexEngine {
  const e = engine as SlangRegexEngine | null;
  return !!e && typeof e === "object" && !!e.registry && Array.isArray(e.registry.patterns) && !!e.runtime && Array.isArray(e.runtime.chunks) && e.runtime.byExpression instanceof Map;
}

export function executeSlangRegex(input: PreprocessingResult, engine: SlangRegexEngine, options: RegexExecutionOptions = {}): RegexExecutionResult {
  const policy: OverlapPolicy = options.overlapPolicy ?? "maximal";
  try {
    if (!isEngine(engine)) return emptyResult("INVALID_INPUT", policy, ["The regex registry is missing or damaged. Rebuild it from the dictionary."]);
    const problem = describeInputProblem(input);
    if (problem) return emptyResult("INVALID_INPUT", policy, [problem]);
    const checked = engine.registry.validPatterns;
    if (input.status === "INVALID_INPUT") return emptyResult("INVALID_INPUT", policy, [...input.warnings], 0, checked);
    if (input.tokens.length === 0) return emptyResult("EMPTY_INPUT", policy, ["No word tokens to match."], 0, checked);

    const started = performance.now();
    const limit = options.maxMatches && options.maxMatches > 0 ? Math.floor(options.maxMatches) : DEFAULT_MAX_MATCHES;
    const { hits, truncated } = runChunks(engine.runtime.chunks, input.normalizedText, limit, new Set(input.tokens));
    const collected = collectMatches(hits, engine.registry.patterns, engine.runtime.byExpression, input, buildTokenIndex(input.tokenDetails));
    const matches = resolveOverlaps(collected.matches, policy);

    const warnings = [...collected.warnings];
    if (truncated) warnings.push(`Stopped after ${limit} raw matches (the safety cap). Later matches are not listed.`);
    if (engine.registry.invalidPatterns > 0) warnings.push(`${engine.registry.invalidPatterns} pattern(s) are invalid and were not run.`);

    return {
      status: matches.length > 0 ? "MATCH_FOUND" : "NO_MATCH",
      totalTokensProcessed: input.tokens.length,
      totalMatches: matches.length,
      matches,
      rawMatches: collected.matches,
      overlapPolicy: policy,
      totalPatternsChecked: checked,
      totalPatternsMatched: collected.matchedPatternIds.size,
      warnings,
      executionMilliseconds: performance.now() - started,
    };
  } catch (error) {
    return emptyResult("INVALID_INPUT", policy, [`Regex execution failed: ${error instanceof Error ? error.message : String(error)}`]);
  }
}

export function recognizeSlangRegex(
  text: string,
  engine: SlangRegexEngine,
  options?: RegexExecutionOptions,
): { preprocessing: PreprocessingResult; execution: RegexExecutionResult } {
  const preprocessing = preprocessText(text);
  return { preprocessing, execution: executeSlangRegex(preprocessing, engine, options) };
}
