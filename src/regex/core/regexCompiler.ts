/**
 * Compilation. Patterns are compiled in bounded groups ("chunks") instead of one giant expression or 100,000 tiny
 * ones. A chunk's combined source is
 *
 *     (?<!W)(?=((?:P1|P2|…)(?!W)))        W = word character class, P = escaped pattern body, longest first
 *
 * - The alternatives are ordered longest first, so `main character energy` is tried before `main character` and `main`.
 * - The boundary assertions sit OUTSIDE the alternation, so if the longest alternative fails the boundary, the engine
 *   backtracks to a shorter one.
 * - The whole match is a zero-width lookahead with a capture group. A zero-width match does not consume text, so
 *   patterns that start inside an earlier match (and repeats such as `bro bro bro`) are still found.
 * - The pattern bodies are literals joined by `\s+`. There are no nested quantifiers, so backtracking cannot explode.
 *
 * If a chunk fails to compile, it is split in half and retried, down to single patterns. A pattern that still
 * fails is marked invalid and its error is recorded. Nothing is hidden and nothing throws.
 */
import type { CompiledChunk, CompileFailure, RegexPattern } from "../types.ts";
import { BOUNDARY_AFTER, BOUNDARY_BEFORE, buildPatternBody } from "./regexEscaper.ts";

export const REGEX_FLAGS = "gu";

type Compile = (source: string, flags: string) => RegExp;
const defaultCompile: Compile = (source, flags) => new RegExp(source, flags);

export interface CompilationResult {
  chunks: CompiledChunk[];
  failures: CompileFailure[];
  /** Chunks that failed as a whole and were split. */
  splitChunks: number;
}

/** Combined source for a group of patterns (already ordered longest first). */
export function buildChunkSource(bodies: readonly string[]): string {
  return `${BOUNDARY_BEFORE}(?=((?:${bodies.join("|")})${BOUNDARY_AFTER}))`;
}

/** Longest first (by token count, then length), ties alphabetical, so the order is deterministic. */
function longestFirst(a: RegexPattern, b: RegexPattern): number {
  const tokensA = a.normalizedExpression.split(" ").length;
  const tokensB = b.normalizedExpression.split(" ").length;
  if (tokensA !== tokensB) return tokensB - tokensA;
  if (a.normalizedExpression.length !== b.normalizedExpression.length) return b.normalizedExpression.length - a.normalizedExpression.length;
  return a.normalizedExpression < b.normalizedExpression ? -1 : a.normalizedExpression > b.normalizedExpression ? 1 : 0;
}

export function compilePatterns(patterns: RegexPattern[], chunkSize: number, compile: Compile = defaultCompile): CompilationResult {
  const size = Number.isFinite(chunkSize) && chunkSize >= 1 ? Math.floor(chunkSize) : 1;
  const chunks: CompiledChunk[] = [];
  const failures: CompileFailure[] = [];
  let splitChunks = 0;

  // Bodies are escaped once and reused when a chunk has to be split.
  const bodyOf = new Map<string, string>();
  const body = (p: RegexPattern) => {
    let value = bodyOf.get(p.patternId);
    if (value === undefined) {
      value = buildPatternBody(p.normalizedExpression.split(" "));
      bodyOf.set(p.patternId, value);
    }
    return value;
  };

  const tryCompile = (group: RegexPattern[]): boolean => {
    if (group.length === 0) return true;
    const ordered = [...group].sort(longestFirst);
    const source = buildChunkSource(ordered.map(body));
    try {
      const scan = compile(source, REGEX_FLAGS);
      if (!(scan instanceof RegExp)) throw new TypeError("compiler did not return a RegExp");
      let sticky: RegExp | null = null;
      chunks.push({
        index: -1,
        patternIds: ordered.map((p) => p.patternId),
        firstTokens: new Set(ordered.map((p) => p.normalizedExpression.split(" ")[0]!)),
        source,
        scan,
        sticky: () => (sticky ??= compile(source, "yu")),
      });
      return true;
    } catch (error) {
      if (group.length === 1) {
        const only = group[0]!;
        only.valid = false;
        only.error = error instanceof Error ? error.message : String(error);
        failures.push({ patternId: only.patternId, normalizedExpression: only.normalizedExpression, error: only.error });
        return false;
      }
      splitChunks++;
      const middle = Math.ceil(group.length / 2);
      tryCompile(group.slice(0, middle));
      tryCompile(group.slice(middle));
      return false;
    }
  };

  for (let start = 0; start < patterns.length; start += size) tryCompile(patterns.slice(start, start + size));
  chunks.forEach((chunk, index) => (chunk.index = index));
  return { chunks, failures, splitChunks };
}
