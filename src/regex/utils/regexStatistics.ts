/**
 * Plain-number summaries of a built engine, for the Regex Lab, the report script and the docs.
 */
import type { SlangRegexEngine } from "../types.ts";

export interface RegistrySummary {
  totalPatterns: number;
  validPatterns: number;
  invalidPatterns: number;
  duplicatePatterns: number;
  skippedPatterns: number;
  chunkCount: number;
  chunkSize: number;
  buildVersion: string;
  /** How many patterns have 1, 2, 3, … tokens. */
  patternsByTokenCount: Record<number, number>;
  buildMilliseconds: number;
  compileMilliseconds: number;
  /** Total characters of regex source generated for the individual patterns. */
  totalSourceCharacters: number;
}

export function summarizeRegistry(engine: SlangRegexEngine): RegistrySummary {
  const patternsByTokenCount: Record<number, number> = {};
  let totalSourceCharacters = 0;
  for (const p of engine.registry.patterns) {
    const n = p.normalizedExpression.split(" ").length;
    patternsByTokenCount[n] = (patternsByTokenCount[n] ?? 0) + 1;
    totalSourceCharacters += p.regexSource.length;
  }
  return {
    totalPatterns: engine.registry.totalPatterns,
    validPatterns: engine.registry.validPatterns,
    invalidPatterns: engine.registry.invalidPatterns,
    duplicatePatterns: engine.report.duplicatePatterns.length,
    skippedPatterns: engine.report.skippedPatterns.length,
    chunkCount: engine.report.chunkCount,
    chunkSize: engine.report.chunkSize,
    buildVersion: engine.registry.buildVersion,
    patternsByTokenCount,
    buildMilliseconds: engine.report.timings.totalMilliseconds,
    compileMilliseconds: engine.report.timings.compileMilliseconds,
    totalSourceCharacters,
  };
}
