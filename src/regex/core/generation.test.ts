import { describe, expect, it } from "vitest";
import { buildRegexEngine, serializeRegistry } from "../index";
import { escapeRegexLiteral, buildPatternSource, buildPatternBody } from "./regexEscaper";
import { extractPatterns } from "./patternExtractor";
import { generatePatterns, computeBuildVersion } from "./regexGenerator";
import { normalizePatternTokens, toExpression } from "./patternNormalizer";
import { entry } from "../../test/regexFixtures";

const expressions = (entries: ReturnType<typeof entry>[]) => buildRegexEngine(entries).registry.patterns.map((p) => p.normalizedExpression);

describe("regex escaping", () => {
  const metacharacters = [".", "*", "+", "?", "^", "$", "{", "}", "(", ")", "|", "[", "]", "\\", "/"];

  it.each(metacharacters)("escapes %s so it matches only itself", (character) => {
    const re = new RegExp(`^${escapeRegexLiteral(character)}$`, "u");
    expect(re.test(character)).toBe(true);
    expect(re.test("a")).toBe(false);
    expect(re.test("")).toBe(false);
  });

  it.each(["c++", "c#", "a+b", "100%", "what?", "(whatever)", "a.b", "x|y", "[z]", "{1,3}", "^$", "back\\slash"])("makes %s a literal", (text) => {
    const re = new RegExp(`^${escapeRegexLiteral(text)}$`, "u");
    expect(re.test(text)).toBe(true);
    // As regex source these would match other strings. Escaped, they do not.
    expect(re.test(text + text)).toBe(false);
  });

  it("does not let escaped text behave as a quantifier or alternation", () => {
    expect(new RegExp(`^${escapeRegexLiteral("a+b")}$`, "u").test("aab")).toBe(false);
    expect(new RegExp(`^${escapeRegexLiteral("what?")}$`, "u").test("wha")).toBe(false);
    expect(new RegExp(`^${escapeRegexLiteral("x|y")}$`, "u").test("x")).toBe(false);
    expect(new RegExp(`^${escapeRegexLiteral(".*")}$`, "u").test("anything")).toBe(false);
  });

  it("builds a boundary-safe source that compiles with the u flag even for metacharacter tokens", () => {
    const re = new RegExp(buildPatternSource(["c++"]), "u");
    expect(re.test("i like c++ a lot")).toBe(true);
    expect(re.test("ccc")).toBe(false);
    expect(buildPatternBody(["no", "cap"])).toBe(String.raw`no\s+cap`);
  });
});

describe("pattern normalisation", () => {
  it("reuses the Phase 03 dictionary normaliser", () => {
    expect(normalizePatternTokens("No-Cap")).toEqual(["no", "cap"]);
    expect(normalizePatternTokens("  Main   Character  ")).toEqual(["main", "character"]);
    expect(normalizePatternTokens("Ain’t")).toEqual(["ain't"]);
    expect(normalizePatternTokens("🧵")).toEqual([]);
    expect(toExpression(["no", "cap"])).toBe("no cap");
  });
});

describe("pattern generation", () => {
  it("generates single-word and multi-word patterns with escaped, bounded sources", () => {
    const { registry } = buildRegexEngine([entry("rizz", "rizz"), entry("no-cap", "No Cap")]);
    const byExpression = new Map(registry.patterns.map((p) => [p.normalizedExpression, p]));
    expect(byExpression.get("rizz")!.regexSource).toBe(String.raw`(?<![\p{L}\p{N}\p{M}_'])rizz(?![\p{L}\p{N}\p{M}_'])`);
    expect(byExpression.get("no cap")!.regexSource).toBe(String.raw`(?<![\p{L}\p{N}\p{M}_'])no\s+cap(?![\p{L}\p{N}\p{M}_'])`);
    expect(byExpression.get("no cap")!.dictionaryEntryIds).toEqual(["no-cap"]);
  });

  it("adds alternative spellings and abbreviations as separate patterns of the same entry", () => {
    const { registry, report } = buildRegexEngine([entry("rizz", "rizz", ["riz", "rizzz"], ["rz"])]);
    expect(registry.patterns.map((p) => p.normalizedExpression).sort()).toEqual(["riz", "rizz", "rizzz", "rz"]);
    expect(registry.patterns.every((p) => p.dictionaryEntryIds.join() === "rizz")).toBe(true);
    expect(report.patternsByKind).toEqual({ term: 1, "alternative-spelling": 2, abbreviation: 1 });
  });

  it("can switch alternative spellings and abbreviations off", () => {
    const entries = [entry("rizz", "rizz", ["riz"], ["rz"])];
    expect(expressions(entries)).toHaveLength(3);
    const { registry } = buildRegexEngine(entries, { includeAlternativeSpellings: false, includeAbbreviations: false });
    expect(registry.patterns.map((p) => p.normalizedExpression)).toEqual(["rizz"]);
  });

  it("treats a hyphen as a space, like Phase 03", () => {
    expect(expressions([entry("no-cap", "no-cap")])).toEqual(["no cap"]);
  });

  it("merges equal expressions, keeps every entry id, and reports the duplicate", () => {
    const { registry, report } = buildRegexEngine([entry("a", "Sweaty"), entry("b", "sweaty"), entry("c", "other")]);
    expect(registry.totalPatterns).toBe(2);
    const sweaty = registry.patterns.find((p) => p.normalizedExpression === "sweaty")!;
    expect(sweaty.dictionaryEntryIds).toEqual(["a", "b"]);
    expect(report.duplicatePatterns).toEqual([{ patternId: sweaty.patternId, normalizedExpression: "sweaty", entryIds: ["a", "b"] }]);
  });

  it("registers an expression once when an entry's term and alternative normalise to the same tokens", () => {
    const { registry, report } = buildRegexEngine([entry("nc", "no cap", ["No-Cap"])]);
    expect(registry.totalPatterns).toBe(1);
    expect(report.duplicatePatterns).toEqual([]);
  });

  it("does not create case variants: one lowercase pattern covers every capitalisation", () => {
    expect(expressions([entry("a", "RIZZ"), entry("b", "Rizz")])).toEqual(["rizz"]);
  });

  it("handles Unicode terms and normalises them to NFC", () => {
    const composed = expressions([entry("cafe", "café")]);
    const decomposed = expressions([entry("cafe", "café")]);
    expect(composed).toEqual(["café"]);
    expect(decomposed).toEqual(composed);
    expect(expressions([entry("n", "Ñandú"), entry("k", "привет мир")])).toEqual(["ñandú", "привет мир"]);
  });

  it("skips empty, blank, emoji-only and non-string texts with a reason, and never throws", () => {
    const bad = [
      entry("empty", ""),
      entry("blank", "   "),
      entry("emoji", "🧵", ["🧵🧵"]),
      { id: "weird", term: "ok", alternativeSpellings: [42 as unknown as string, null as unknown as string], abbreviations: [] },
      { id: "", term: "no id", alternativeSpellings: [], abbreviations: [] },
      null as unknown as ReturnType<typeof entry>,
    ];
    const { registry, report } = buildRegexEngine(bad);
    expect(registry.patterns.map((p) => p.normalizedExpression)).toEqual(["ok"]);
    expect(report.skippedPatterns.length).toBeGreaterThanOrEqual(6);
    expect(report.skippedPatterns.every((s) => s.reason.length > 0)).toBe(true);
    expect(() => buildRegexEngine(undefined as unknown as [])).not.toThrow();
    expect(buildRegexEngine(undefined as unknown as []).report.warnings[0]).toMatch(/not an array/);
  });

  it("treats dictionary text as data: metacharacters never become regex operators", () => {
    // Phase 03 turns punctuation and symbols into separators, so these become plain word patterns.
    expect(expressions([entry("a", "c++")])).toEqual(["c"]);
    expect(expressions([entry("a", "c#")])).toEqual(["c"]);
    expect(expressions([entry("a", "a+b")])).toEqual(["a b"]);
    expect(expressions([entry("a", "100%")])).toEqual(["100"]);
    expect(expressions([entry("a", "what?")])).toEqual(["what"]);
    expect(expressions([entry("a", "(whatever)")])).toEqual(["whatever"]);
    expect(expressions([entry("a", ".*")])).toEqual([]);
    const hostile = buildRegexEngine([entry("a", "(a+)+$"), entry("b", "x|y"), entry("c", "[abc]"), entry("d", "\\d+")]);
    for (const p of hostile.registry.patterns) {
      // The only operators in a generated source are the ones the generator writes itself.
      const withoutKnown = p.regexSource.replaceAll(String.raw`(?<![\p{L}\p{N}\p{M}_'])`, "").replaceAll(String.raw`(?![\p{L}\p{N}\p{M}_'])`, "").replaceAll(String.raw`\s+`, " ");
      expect(withoutKnown).toMatch(/^[\p{L}\p{N} ]+$/u);
    }
    expect(hostile.registry.invalidPatterns).toBe(0);
  });

  it("orders patterns and assigns ids deterministically", () => {
    const entries = [entry("c", "charm"), entry("a", "ate"), entry("b", "bet")];
    const first = buildRegexEngine(entries).registry;
    const reversed = buildRegexEngine([...entries].reverse()).registry;
    expect(first.patterns.map((p) => [p.patternId, p.normalizedExpression])).toEqual([["rx00001", "ate"], ["rx00002", "bet"], ["rx00003", "charm"]]);
    expect(reversed).toEqual(first);
    expect(reversed.buildVersion).toBe(first.buildVersion);
  });

  it("changes the build version when the pattern set changes", () => {
    const a = buildRegexEngine([entry("a", "ate")]).registry.buildVersion;
    const b = buildRegexEngine([entry("a", "ate"), entry("b", "bet")]).registry.buildVersion;
    const c = buildRegexEngine([entry("a", "ate")], { chunkSize: 7 }).registry.buildVersion;
    expect(new Set([a, b, c]).size).toBe(3);
    expect(a).toMatch(/^rx1-[0-9a-f]{16}-1$/);
  });

  it("keeps the registry as plain data: no RegExp objects, JSON round trip is lossless", () => {
    const engine = buildRegexEngine([entry("nc", "no cap", ["nocap"]), entry("r", "rizz")]);
    const json = serializeRegistry(engine);
    expect(JSON.parse(json)).toEqual(engine.registry);
    expect(json).not.toContain("scan");
    expect(json).not.toContain("sticky");
    expect(engine.registry.totalPatterns).toBe(engine.registry.validPatterns + engine.registry.invalidPatterns);
    // The compiled objects live only in `runtime`.
    expect(engine.runtime.chunks[0]!.scan).toBeInstanceOf(RegExp);
  });

  it("exposes each stage on its own", () => {
    const { patterns, skipped } = extractPatterns([entry("a", "No Cap", ["nocap"]), entry("b", "🧵")]);
    expect(patterns.map((p) => p.tokens)).toEqual([["no", "cap"], ["nocap"]]);
    expect(skipped).toHaveLength(1);
    const generation = generatePatterns(patterns);
    expect(generation.patterns).toHaveLength(2);
    expect(computeBuildVersion(generation.patterns, 256)).toBe(computeBuildVersion(generation.patterns, 256));
  });
});
