/**
 * Pattern generation: extracted dictionary texts → deduplicated registry records.
 *
 * - Equal normalised expressions are merged into ONE pattern that keeps every owning entry id (and is reported as a duplicate).
 * - Order is deterministic: patterns are sorted by expression (plain code-unit order, no locale), and ids follow that order.
 * - `buildVersion` is a hash of the sorted expressions and the generator settings, so equal dictionaries give equal versions
 *   and any change to the pattern set changes the version.
 */
import type { DuplicatePattern, ExtractedPattern, PatternSource, RegexPattern } from "../types.ts";
import { toExpression } from "./patternNormalizer.ts";
import { buildPatternSource, BOUNDARY_AFTER, BOUNDARY_BEFORE, TOKEN_SEPARATOR } from "./regexEscaper.ts";

/** Bump when the generated regex shape changes, so cached versions are never confused. */
export const GENERATOR_VERSION = 1;

export interface Generation {
  patterns: RegexPattern[];
  duplicates: DuplicatePattern[];
}

const compareText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

export function generatePatterns(extracted: readonly ExtractedPattern[]): Generation {
  const byExpression = new Map<string, { tokens: string[]; sources: PatternSource[]; ids: string[] }>();
  for (const p of extracted) {
    const expression = toExpression(p.tokens);
    let group = byExpression.get(expression);
    if (!group) {
      group = { tokens: p.tokens, sources: [], ids: [] };
      byExpression.set(expression, group);
    }
    group.sources.push({ entryId: p.entryId, kind: p.kind, text: p.text });
    if (!group.ids.includes(p.entryId)) group.ids.push(p.entryId);
  }

  const expressions = [...byExpression.keys()].sort(compareText);
  const width = Math.max(5, String(expressions.length).length);
  const patterns: RegexPattern[] = [];
  const duplicates: DuplicatePattern[] = [];
  expressions.forEach((expression, index) => {
    const group = byExpression.get(expression)!;
    const patternId = `rx${String(index + 1).padStart(width, "0")}`;
    patterns.push({
      patternId,
      normalizedExpression: expression,
      regexSource: buildPatternSource(group.tokens),
      dictionaryEntryIds: group.ids,
      sources: group.sources,
      valid: true,
    });
    if (group.ids.length > 1) duplicates.push({ patternId, normalizedExpression: expression, entryIds: group.ids });
  });
  return { patterns, duplicates };
}

/** FNV-1a 32-bit over a string, as 8 hex digits. Not cryptographic; only a stable fingerprint. */
function fnv1a(text: string, seed = 0x811c9dc5): number {
  let hash = seed;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function computeBuildVersion(patterns: readonly RegexPattern[], chunkSize: number): string {
  const shape = `${GENERATOR_VERSION}|${BOUNDARY_BEFORE}|${TOKEN_SEPARATOR}|${BOUNDARY_AFTER}|${chunkSize}`;
  let a = fnv1a(shape);
  let b = fnv1a(shape, 0x9e3779b9);
  for (const p of patterns) {
    const line = `${p.normalizedExpression}\u0001${p.dictionaryEntryIds.join(",")}\u0002`;
    a = fnv1a(line, a);
    b = fnv1a(line, b ^ 0x85ebca6b);
  }
  return `rx${GENERATOR_VERSION}-${a.toString(16).padStart(8, "0")}${b.toString(16).padStart(8, "0")}-${patterns.length}`;
}
