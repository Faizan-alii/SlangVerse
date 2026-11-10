/**
 * Registry service: builds the engine from dictionary entries and caches it.
 *
 *   buildRegexEngine(entries, options)   extract → normalise → generate → compile (pure; always builds)
 *   getRegexEngine(dictionary, options)  build once per dictionary and reuse (bounded cache)
 *   rebuildRegexEngine(dictionary, ...)  discard the cached engine and build a fresh one (dictionary data changed)
 *   serializeRegistry(engine)            the registry as JSON text (patterns and counts only; no RegExp objects)
 */
import { compilePatterns } from "../core/regexCompiler.ts";
import { computeBuildVersion, generatePatterns } from "../core/regexGenerator.ts";
import { extractPatterns } from "../core/patternExtractor.ts";
import { createEngineCache } from "../utils/regexCache.ts";
import {
  DEFAULT_CHUNK_SIZE,
  type PatternKind,
  type RegexBuildOptions,
  type RegexBuildReport,
  type RegexDictionaryEntry,
  type RegexRegistry,
  type SlangRegexEngine,
} from "../types.ts";

export function buildRegexEngine(entries: readonly RegexDictionaryEntry[], options: RegexBuildOptions = {}): SlangRegexEngine {
  const startedAt = performance.now();
  const chunkSize = options.chunkSize && options.chunkSize >= 1 ? Math.floor(options.chunkSize) : DEFAULT_CHUNK_SIZE;
  const warnings: string[] = [];
  const safeEntries = Array.isArray(entries) ? entries : [];
  if (!Array.isArray(entries)) warnings.push("Dictionary entries were not an array; the registry is empty.");

  const extractStart = performance.now();
  const { patterns: extracted, skipped } = extractPatterns(safeEntries, options);
  const extractMilliseconds = performance.now() - extractStart;

  const generateStart = performance.now();
  const { patterns, duplicates } = generatePatterns(extracted);
  const generateMilliseconds = performance.now() - generateStart;

  const compileStart = performance.now();
  const { chunks, failures, splitChunks } = compilePatterns(patterns, chunkSize, options.compile);
  const compileMilliseconds = performance.now() - compileStart;

  const byExpression = new Map<string, number>();
  patterns.forEach((p, index) => {
    if (p.valid) byExpression.set(p.normalizedExpression, index);
  });

  const invalid = patterns.filter((p) => !p.valid).length;
  const registry: RegexRegistry = {
    patterns,
    totalPatterns: patterns.length,
    validPatterns: patterns.length - invalid,
    invalidPatterns: invalid,
    buildVersion: computeBuildVersion(patterns, chunkSize),
  };

  const patternsByKind: Record<PatternKind, number> = { term: 0, "alternative-spelling": 0, abbreviation: 0 };
  for (const p of extracted) patternsByKind[p.kind]++;
  if (failures.length > 0) warnings.push(`${failures.length} pattern(s) failed to compile and are marked invalid.`);

  const report: RegexBuildReport = {
    entryCount: safeEntries.length,
    patternsByKind,
    skippedPatterns: skipped,
    duplicatePatterns: duplicates,
    compileFailures: failures,
    chunkSize,
    chunkCount: chunks.length,
    splitChunks,
    warnings,
    timings: { extractMilliseconds, generateMilliseconds, compileMilliseconds, totalMilliseconds: performance.now() - startedAt },
  };
  return { registry, report, runtime: { chunks, byExpression } };
}

const cache = createEngineCache(4);
const optionsKey = (o: RegexBuildOptions = {}) =>
  `${o.includeAlternativeSpellings ?? true}|${o.includeAbbreviations ?? true}|${o.chunkSize ?? DEFAULT_CHUNK_SIZE}|${o.compile ? "custom" : "default"}`;

export function getRegexEngine(dictionary: { entries: readonly RegexDictionaryEntry[] }, options?: RegexBuildOptions): SlangRegexEngine {
  const key = optionsKey(options);
  const cached = cache.get(dictionary.entries, key);
  if (cached) return cached;
  const engine = buildRegexEngine(dictionary.entries, options);
  cache.set(dictionary.entries, key, engine);
  return engine;
}

export function rebuildRegexEngine(dictionary: { entries: readonly RegexDictionaryEntry[] }, options?: RegexBuildOptions): SlangRegexEngine {
  cache.delete(dictionary.entries);
  return getRegexEngine(dictionary, options);
}

export function clearRegexEngineCache(): void {
  cache.clear();
}

export function regexEngineCacheSize(): number {
  return cache.size;
}

/** The registry as JSON. Compiled RegExp objects are not part of it; they exist only in memory. */
export function serializeRegistry(engine: SlangRegexEngine): string {
  return JSON.stringify(engine.registry);
}
