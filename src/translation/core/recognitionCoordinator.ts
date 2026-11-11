/**
 * Recognition coordinator: runs the Phase 04 DFA and the Phase 05 Regex engine on the SAME preprocessing result and
 * converts their outputs to one common span shape. The engines stay independent; nothing here looks inside them.
 *
 * Each engine runs in its own try/catch. A thrown error or an INVALID_INPUT status marks that engine FAILED, and
 * the other engine's result is kept. Both engines are always run (neither is skipped).
 *
 * The DFA is asked for ALL occurrences and the Regex engine's RAW matches are used, so overlap resolution happens
 * once, in the translation layer, and no engine hides anything from it.
 */
import { executeSlangDFA } from "../../automata/dfa/index.ts";
import { executeSlangRegex } from "../../regex/index.ts";
import type { DFAExecutionResult, SlangAutomaton } from "../../automata/dfa/index.ts";
import type { RegexExecutionResult, SlangRegexEngine } from "../../regex/index.ts";
import type { PreprocessingResult } from "../../preprocessing/types.ts";
import type { EngineName, EngineRun, RecognitionEngines, RecognitionOutcome, RecognizedSpan } from "../types.ts";

/** Production engines bound to an already built automaton and registry (never rebuilt per sentence). */
export function createRecognitionEngines(automaton: SlangAutomaton, regex: SlangRegexEngine): RecognitionEngines {
  return {
    dfa: (input) => executeSlangDFA(input, automaton, { matchPolicy: "all", trace: false }),
    regex: (input) => executeSlangRegex(input, regex, { overlapPolicy: "all" }),
  };
}

const now = () => performance.now();

function validSpan(input: PreprocessingResult, span: RecognizedSpan): string | null {
  const n = input.tokens.length;
  if (!Number.isInteger(span.startTokenIndex) || !Number.isInteger(span.endTokenIndex) || span.startTokenIndex < 0 || span.endTokenIndex < span.startTokenIndex || span.endTokenIndex >= n) {
    return `${span.engine} reported token range ${span.startTokenIndex}–${span.endTokenIndex} outside the ${n} tokens`;
  }
  if (!Number.isInteger(span.originalStart) || !Number.isInteger(span.originalEnd) || span.originalStart < 0 || span.originalEnd <= span.originalStart || span.originalEnd > input.originalText.length) {
    return `${span.engine} reported characters [${span.originalStart}, ${span.originalEnd}) outside the text`;
  }
  if (input.tokens.slice(span.startTokenIndex, span.endTokenIndex + 1).join(" ") !== span.normalizedPattern) {
    return `${span.engine} reported "${span.normalizedPattern}" for tokens that read "${input.tokens.slice(span.startTokenIndex, span.endTokenIndex + 1).join(" ")}"`;
  }
  if (span.entryIds.length === 0) return `${span.engine} reported "${span.normalizedPattern}" without a dictionary entry id`;
  return null;
}

function failed(engine: EngineName, engineStatus: string, error: string, started: number): EngineRun {
  return { engine, status: "FAILED", engineStatus, spans: [], warnings: [], error, milliseconds: now() - started };
}

function runDfa(engines: RecognitionEngines, input: PreprocessingResult): EngineRun {
  const started = now();
  let result: DFAExecutionResult;
  try {
    result = engines.dfa(input);
  } catch (error) {
    return failed("DFA", "ERROR", error instanceof Error ? error.message : String(error), started);
  }
  if (!result || result.status === "INVALID_INPUT") return failed("DFA", result?.status ?? "ERROR", result?.warnings?.[0] ?? "The DFA rejected the input.", started);

  const warnings = [...result.warnings];
  const spans: RecognizedSpan[] = [];
  for (const m of result.matches) {
    const span: RecognizedSpan = {
      engine: "DFA",
      entryIds: [...m.entryIds],
      normalizedPattern: m.normalizedPattern.join(" "),
      startTokenIndex: m.startTokenIndex,
      endTokenIndex: m.endTokenIndex,
      originalStart: m.originalStart,
      originalEnd: m.originalEnd,
      matchedText: m.matchedText,
      reference: m.acceptingStateId,
    };
    const problem = validSpan(input, span);
    if (problem) warnings.push(`Ignored an invalid match: ${problem}.`);
    else spans.push(span);
  }
  return { engine: "DFA", status: "OK", engineStatus: result.status, spans, warnings, milliseconds: now() - started };
}

function runRegex(engines: RecognitionEngines, input: PreprocessingResult): EngineRun {
  const started = now();
  let result: RegexExecutionResult;
  try {
    result = engines.regex(input);
  } catch (error) {
    return failed("REGEX", "ERROR", error instanceof Error ? error.message : String(error), started);
  }
  if (!result || result.status === "INVALID_INPUT") return failed("REGEX", result?.status ?? "ERROR", result?.warnings?.[0] ?? "The Regex engine rejected the input.", started);

  const warnings = [...result.warnings];
  const spans: RecognizedSpan[] = [];
  for (const m of result.rawMatches) {
    if (m.originalStart === undefined || m.originalEnd === undefined) {
      warnings.push(`Ignored "${m.normalizedPattern}": the Regex engine could not give its original position.`);
      continue;
    }
    const span: RecognizedSpan = {
      engine: "REGEX",
      entryIds: [...m.dictionaryEntryIds],
      normalizedPattern: m.normalizedPattern,
      startTokenIndex: m.startTokenIndex,
      endTokenIndex: m.endTokenIndex,
      originalStart: m.originalStart,
      originalEnd: m.originalEnd,
      matchedText: m.matchedText,
      reference: m.patternId,
    };
    const problem = validSpan(input, span);
    if (problem) warnings.push(`Ignored an invalid match: ${problem}.`);
    else spans.push(span);
  }
  return { engine: "REGEX", status: "OK", engineStatus: result.status, spans, warnings, milliseconds: now() - started };
}

/** Runs both engines on the same input. Never throws. */
export function runRecognition(input: PreprocessingResult, engines: RecognitionEngines): RecognitionOutcome {
  return { dfa: runDfa(engines, input), regex: runRegex(engines, input) };
}
