/**
 * Validation. Two checks that never throw (each check is isolated; a broken structure becomes a failed check):
 *
 *   validateRegexRegistry(engine, options)   is the registry internally consistent, and does every regex really
 *                                            recognise its own expression?
 *   validateRegexResult(result, input)       are the reported matches consistent with the input text?
 */
import { normalizeDictionaryTerm } from "../../preprocessing/core/textTokenizer.ts";
import type { PreprocessingResult } from "../../preprocessing/types.ts";
import type { RegexDictionaryEntry, RegexExecutionResult, RegexValidationReport, SlangRegexEngine, ValidationCheck, ValidationIssue } from "../types.ts";
import { computeBuildVersion } from "./regexGenerator.ts";
import { buildPatternSource } from "./regexEscaper.ts";
import { scanChunk } from "./regexExecutor.ts";

export interface ValidateRegistryOptions {
  /** When given, every referenced entry id must exist here, and every entry with a usable term must own a pattern. */
  entries?: readonly RegexDictionaryEntry[];
  /** Run each valid pattern against its own expression (slow for very large registries). Default true. */
  selfTest?: boolean;
}

function finish(checks: ValidationCheck[], issues: ValidationIssue[]): RegexValidationReport {
  return { valid: checks.every((c) => c.passed), checks, issues };
}

function runCheck(checks: ValidationCheck[], issues: ValidationIssue[], name: string, body: () => string[]) {
  try {
    const problems = body();
    checks.push({ name, passed: problems.length === 0, detail: problems.length === 0 ? "ok" : `${problems.length} problem(s)` });
    for (const message of problems.slice(0, 20)) issues.push({ check: name, message });
  } catch (error) {
    const message = `check crashed: ${error instanceof Error ? error.message : String(error)}`;
    checks.push({ name, passed: false, detail: message });
    issues.push({ check: name, message });
  }
}

export function validateRegexRegistry(engine: SlangRegexEngine, options: ValidateRegistryOptions = {}): RegexValidationReport {
  const checks: ValidationCheck[] = [];
  const issues: ValidationIssue[] = [];
  const registry = engine?.registry;
  if (!registry || !Array.isArray(registry.patterns) || !engine.runtime || !Array.isArray(engine.runtime.chunks)) {
    checks.push({ name: "structure", passed: false, detail: "registry or runtime is missing" });
    issues.push({ check: "structure", message: "The registry or its compiled runtime is missing." });
    return finish(checks, issues);
  }
  const patterns = registry.patterns;

  runCheck(checks, issues, "counts", () => {
    const problems: string[] = [];
    const valid = patterns.filter((p) => p.valid).length;
    if (registry.totalPatterns !== patterns.length) problems.push(`totalPatterns ${registry.totalPatterns} ≠ ${patterns.length} records`);
    if (registry.validPatterns !== valid) problems.push(`validPatterns ${registry.validPatterns} ≠ ${valid} valid records`);
    if (registry.invalidPatterns !== patterns.length - valid) problems.push(`invalidPatterns ${registry.invalidPatterns} ≠ ${patterns.length - valid}`);
    return problems;
  });

  runCheck(checks, issues, "unique ids and expressions", () => {
    const problems: string[] = [];
    const ids = new Set<string>();
    const expressions = new Set<string>();
    for (const p of patterns) {
      if (ids.has(p.patternId)) problems.push(`duplicate patternId ${p.patternId}`);
      if (expressions.has(p.normalizedExpression)) problems.push(`duplicate expression "${p.normalizedExpression}"`);
      ids.add(p.patternId);
      expressions.add(p.normalizedExpression);
    }
    return problems;
  });

  runCheck(checks, issues, "expressions are normalised", () => {
    const problems: string[] = [];
    for (const p of patterns) {
      const tokens = normalizeDictionaryTerm(p.normalizedExpression);
      if (tokens.length === 0 || tokens.join(" ") !== p.normalizedExpression) problems.push(`${p.patternId} "${p.normalizedExpression}" is not in normalised form`);
    }
    return problems;
  });

  runCheck(checks, issues, "regex sources", () => {
    const problems: string[] = [];
    for (const p of patterns) {
      const expected = buildPatternSource(p.normalizedExpression.split(" "));
      if (p.regexSource !== expected) problems.push(`${p.patternId} regexSource differs from the generated source`);
    }
    return problems;
  });

  runCheck(checks, issues, "entry ids", () => {
    const problems: string[] = [];
    const known = options.entries ? new Set(options.entries.map((e) => e.id)) : null;
    for (const p of patterns) {
      if (!Array.isArray(p.dictionaryEntryIds) || p.dictionaryEntryIds.length === 0) problems.push(`${p.patternId} has no dictionary entry id`);
      else if (known) for (const id of p.dictionaryEntryIds) if (!known.has(id)) problems.push(`${p.patternId} references unknown entry "${id}"`);
    }
    return problems;
  });

  runCheck(checks, issues, "chunk coverage", () => {
    const problems: string[] = [];
    const inChunk = new Map<string, number>();
    for (const chunk of engine.runtime.chunks) for (const id of chunk.patternIds) inChunk.set(id, (inChunk.get(id) ?? 0) + 1);
    for (const p of patterns) {
      const count = inChunk.get(p.patternId) ?? 0;
      if (p.valid && count !== 1) problems.push(`${p.patternId} is in ${count} chunks (expected 1)`);
      if (!p.valid && count !== 0) problems.push(`${p.patternId} is invalid but still in a chunk`);
    }
    const known = new Set(patterns.map((p) => p.patternId));
    for (const id of inChunk.keys()) if (!known.has(id)) problems.push(`chunk references unknown pattern ${id}`);
    return problems;
  });

  runCheck(checks, issues, "build version", () => {
    const expected = computeBuildVersion(patterns, engine.report?.chunkSize ?? 0);
    return registry.buildVersion === expected ? [] : [`buildVersion ${registry.buildVersion} ≠ recomputed ${expected}`];
  });

  if (options.entries) {
    runCheck(checks, issues, "every usable entry has a pattern", () => {
      const problems: string[] = [];
      const owned = new Set<string>();
      for (const p of patterns) for (const id of p.dictionaryEntryIds) owned.add(id);
      for (const e of options.entries!) {
        if (normalizeDictionaryTerm(e.term).length > 0 && !owned.has(e.id)) problems.push(`entry "${e.id}" (${e.term}) has no pattern`);
      }
      return problems;
    });
  }

  if (options.selfTest ?? true) {
    runCheck(checks, issues, "each regex recognises its own expression", () => {
      const problems: string[] = [];
      const byId = new Map(patterns.map((p) => [p.patternId, p]));
      for (const chunk of engine.runtime.chunks) {
        for (const id of chunk.patternIds) {
          const p = byId.get(id);
          if (!p) continue;
          const hits: Array<{ start: number; expression: string; chunkIndex: number }> = [];
          scanChunk(chunk, p.normalizedExpression, hits, 1000);
          if (!hits.some((h) => h.start === 0 && h.expression === p.normalizedExpression)) problems.push(`${p.patternId} "${p.normalizedExpression}" does not match itself`);
        }
      }
      return problems;
    });
  }
  return finish(checks, issues);
}

export function validateRegexResult(result: RegexExecutionResult, input: PreprocessingResult): RegexValidationReport {
  const checks: ValidationCheck[] = [];
  const issues: ValidationIssue[] = [];

  runCheck(checks, issues, "counts", () => {
    const problems: string[] = [];
    if (result.totalMatches !== result.matches.length) problems.push("totalMatches differs from matches.length");
    if (result.matches.length > result.rawMatches.length) problems.push("more resolved matches than raw matches");
    const expected = result.matches.length > 0 ? "MATCH_FOUND" : input.tokens.length === 0 ? "EMPTY_INPUT" : "NO_MATCH";
    if (result.status !== expected && result.status !== "INVALID_INPUT") problems.push(`status ${result.status} does not fit ${result.matches.length} matches (expected ${expected})`);
    return problems;
  });

  runCheck(checks, issues, "ordering", () => {
    const problems: string[] = [];
    for (const list of [result.matches, result.rawMatches]) {
      for (let i = 1; i < list.length; i++) if (list[i]!.normalizedStart < list[i - 1]!.normalizedStart) problems.push("matches are not ordered by position");
    }
    return problems.slice(0, 1);
  });

  runCheck(checks, issues, "positions", () => {
    const problems: string[] = [];
    for (const m of result.rawMatches) {
      if (input.normalizedText.slice(m.normalizedStart, m.normalizedEnd) !== m.normalizedPattern) problems.push(`"${m.normalizedPattern}" is not at normalised ${m.normalizedStart}–${m.normalizedEnd}`);
      if (m.originalStart === undefined || m.originalEnd === undefined) continue;
      if (m.originalStart < 0 || m.originalEnd > input.originalText.length || m.originalStart >= m.originalEnd) problems.push(`"${m.normalizedPattern}" has original offsets out of range`);
      if (input.originalText.slice(m.originalStart, m.originalEnd) !== m.matchedText) problems.push(`"${m.normalizedPattern}" matchedText is not the original slice`);
      const tokens = input.tokens.slice(m.startTokenIndex, m.endTokenIndex + 1).join(" ");
      if (tokens !== m.normalizedPattern) problems.push(`"${m.normalizedPattern}" token range ${m.startTokenIndex}–${m.endTokenIndex} reads "${tokens}"`);
      if (m.dictionaryEntryIds.length === 0) problems.push(`"${m.normalizedPattern}" has no entry id`);
    }
    return problems;
  });
  return finish(checks, issues);
}
