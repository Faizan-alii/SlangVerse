import { describe, expect, it } from "vitest";
import { buildRegexEngine, executeSlangRegex, getRegexEngine, recognizeSlangRegex, summarizeRegistry, validateRegexRegistry, validateRegexResult } from "../index";
import { getSlangDFA, executeSlangDFA } from "../../automata/dfa"; // test-only: used as an independent cross-check
import { createDictionary } from "../../services/slang/slangRepository";
import { DEFAULT_QUERY, queryDictionary } from "../../services/slang/slangFilters";
import { normalizeDictionaryTerm, preprocessText } from "../../preprocessing";
import { realFiles, realVerification } from "../../test/fixtures";
import { seededRandom } from "../../test/regexFixtures";

// Everything here runs against the REAL Phase 02 dictionary and the REAL Phase 03 preprocessing engine.
const dictionary = createDictionary(realFiles, realVerification);
const engine = getRegexEngine(dictionary);
const run = (text: string) => recognizeSlangRegex(text, engine).execution;
const found = (text: string) => run(text).matches.map((m) => `${m.matchedText}=${m.dictionaryEntryIds.join("+")}`);

describe("registry built from the real dictionary", () => {
  it("is generated from the dictionary with consistent counts", () => {
    const { registry, report } = engine;
    const expected = new Set<string>();
    let extracted = 0;
    for (const e of dictionary.entries) {
      const own = new Set<string>();
      for (const text of [e.term, ...e.alternativeSpellings, ...e.abbreviations]) {
        const tokens = normalizeDictionaryTerm(text);
        if (tokens.length > 0) own.add(tokens.join(" "));
      }
      extracted += own.size;
      for (const x of own) expected.add(x);
    }
    expect(dictionary.entries.length).toBeGreaterThanOrEqual(1000);
    expect(registry.totalPatterns).toBe(expected.size);
    expect(new Set(registry.patterns.map((p) => p.normalizedExpression))).toEqual(expected);
    expect(Object.values(report.patternsByKind).reduce((a, b) => a + b, 0)).toBe(extracted);
    expect(registry.validPatterns).toBe(registry.totalPatterns);
    expect(registry.invalidPatterns).toBe(0);
    expect(report.compileFailures).toEqual([]);
    expect(report.entryCount).toBe(dictionary.entries.length);
    expect(summarizeRegistry(engine).totalPatterns).toBe(registry.totalPatterns);
  });

  it("reports patterns it cannot represent instead of dropping them silently", () => {
    expect(engine.report.skippedPatterns.length).toBeGreaterThan(0);
    for (const skipped of engine.report.skippedPatterns) {
      expect(dictionary.byId.has(skipped.entryId)).toBe(true);
      expect(normalizeDictionaryTerm(skipped.text)).toEqual([]);
    }
  });

  it("keeps every dictionary entry when several entries share an expression", () => {
    expect(engine.report.duplicatePatterns.length).toBeGreaterThan(0);
    for (const dup of engine.report.duplicatePatterns) {
      expect(dup.entryIds.length).toBeGreaterThan(1);
      const ids = run(dup.normalizedExpression).matches.flatMap((m) => m.dictionaryEntryIds);
      expect(ids).toEqual(expect.arrayContaining(dup.entryIds));
    }
  });

  it("only references entry ids that exist, and passes full validation", () => {
    for (const p of engine.registry.patterns) for (const id of p.dictionaryEntryIds) expect(dictionary.byId.has(id)).toBe(true);
    const report = validateRegexRegistry(engine, { entries: dictionary.entries });
    expect(report.issues).toEqual([]);
    expect(report.valid).toBe(true);
    expect(report.checks.length).toBeGreaterThanOrEqual(8);
  });

  it("is deterministic: rebuilding gives the same version and the same pattern list", () => {
    const again = buildRegexEngine(dictionary.entries);
    expect(again.registry).toEqual(engine.registry);
  });

  it("generates the documented real patterns", () => {
    const source = (expression: string) => engine.registry.patterns.find((p) => p.normalizedExpression === expression)?.regexSource;
    expect(source("rizz")).toBe(String.raw`(?<![\p{L}\p{N}\p{M}_'])rizz(?![\p{L}\p{N}\p{M}_'])`);
    expect(source("no cap")).toBe(String.raw`(?<![\p{L}\p{N}\p{M}_'])no\s+cap(?![\p{L}\p{N}\p{M}_'])`);
    expect(source("main character energy")).toBeDefined();
  });
});

describe("recognition on real slang", () => {
  it("recognises every entry's own term and alternative spellings", () => {
    const missing: string[] = [];
    for (const e of dictionary.entries) {
      for (const text of [e.term, ...e.alternativeSpellings, ...e.abbreviations]) {
        if (normalizeDictionaryTerm(text).length === 0) continue;
        const result = run(text);
        if (!result.rawMatches.some((m) => m.dictionaryEntryIds.includes(e.id))) missing.push(`${e.id} <- "${text}"`);
      }
    }
    expect(missing).toEqual([]);
  });

  it("matches the examples from the brief", () => {
    expect(found("Bro, your rizz is strong, no cap!")).toEqual(["Bro=bro", "rizz=rizz", "no cap=no-cap"]);
    expect(found("Main character energy, no cap.")).toEqual(["Main character energy=main-character-energy", "no cap=no-cap"]);
    expect(found("RIZZ!")).toEqual(["RIZZ=rizz"]);
    expect(found("riz")).toEqual(["riz=rizz"]);
  });

  it("does not match slang inside longer words", () => {
    const ids = (text: string) => run(text).matches.flatMap((m) => m.dictionaryEntryIds);
    expect(ids("better")).not.toContain("bet");
    expect(ids("alphabet")).not.toContain("bet");
    expect(ids("bet")).toContain("bet");
  });

  it("returns valid, consistent results for every dictionary example sentence", () => {
    let checked = 0;
    for (const e of dictionary.entries) {
      for (const example of e.examples) {
        const pre = preprocessText(example);
        const result = executeSlangRegex(pre, engine);
        const report = validateRegexResult(result, pre);
        expect(report.issues, example).toEqual([]);
        for (const m of result.matches) for (const id of m.dictionaryEntryIds) expect(dictionary.byId.has(id)).toBe(true);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(500);
  });

  it("uses a real sentence from the dictionary to find its own entry", () => {
    const rizz = dictionary.byId.get("rizz")!;
    const sentence = rizz.examples[0]!;
    expect(run(sentence).matches.flatMap((m) => m.dictionaryEntryIds)).toContain("rizz");
  });
});

describe("the dictionary and Phase 04 are untouched", () => {
  it("keeps dictionary search working", () => {
    expect(queryDictionary(dictionary, { ...DEFAULT_QUERY, text: "rizz" }).items[0]!.term).toBe("rizz");
  });

  it("agrees with an independent oracle on random sentences: every pattern occurrence found, nothing else", () => {
    const rand = seededRandom(2026);
    const vocabulary = engine.registry.patterns.flatMap((p) => p.normalizedExpression.split(" "));
    const filler = ["the", "zzz", "qwerty", "lorem", "ipsum", "hello"];
    const expressions = new Map(engine.registry.patterns.map((p) => [p.normalizedExpression, p]));
    const maxTokens = Math.max(...engine.registry.patterns.map((p) => p.normalizedExpression.split(" ").length));
    let comparedMatches = 0;
    for (let i = 0; i < 400; i++) {
      const length = 1 + Math.floor(rand() * 14);
      const words = Array.from({ length }, () => (rand() < 0.35 ? filler[Math.floor(rand() * filler.length)]! : vocabulary[Math.floor(rand() * vocabulary.length)]!));
      // Vary case and punctuation so the oracle works on Phase 03 tokens, not on raw text.
      const text = words.map((w) => (rand() < 0.2 ? w.toUpperCase() : w) + (rand() < 0.15 ? "," : "")).join(rand() < 0.5 ? " " : "  ");
      const pre = preprocessText(text);
      const result = executeSlangRegex(pre, engine, { overlapPolicy: "all" });

      // Oracle: try every token window against the expression table.
      const expected: string[] = [];
      for (let s = 0; s < pre.tokens.length; s++) {
        for (let e = s; e < Math.min(pre.tokens.length, s + maxTokens); e++) {
          if (expressions.has(pre.tokens.slice(s, e + 1).join(" "))) expected.push(`${s}-${e}`);
        }
      }
      const actual = result.rawMatches.map((m) => `${m.startTokenIndex}-${m.endTokenIndex}`).sort();
      expect(actual, text).toEqual(expected.sort());
      comparedMatches += expected.length;
    }
    expect(comparedMatches).toBeGreaterThan(300);
  });

  it("finds the same occurrences as the Phase 04 DFA, while sharing no code with it", () => {
    const dfa = getSlangDFA(dictionary);
    const texts = dictionary.entries.flatMap((e) => e.examples).concat(["Bro, your rizz is strong, no cap!", "Main character energy, no cap.", "bro bro bro", "no no cap cap", "I said no. Cap is a type of hat."]);
    let compared = 0;
    for (const text of texts) {
      const pre = preprocessText(text);
      const regex = executeSlangRegex(pre, engine, { overlapPolicy: "all" });
      const automaton = executeSlangDFA(pre, dfa, { matchPolicy: "all", trace: false });
      const shape = (items: Array<{ start: number; end: number; ids: string[] }>) => items.map((x) => `${x.start}-${x.end}:${[...x.ids].sort().join("+")}`).sort();
      expect(shape(regex.rawMatches.map((m) => ({ start: m.startTokenIndex, end: m.endTokenIndex, ids: m.dictionaryEntryIds }))), text).toEqual(
        shape(automaton.matches.map((m) => ({ start: m.startTokenIndex, end: m.endTokenIndex, ids: m.entryIds }))),
      );
      const resolved = executeSlangRegex(pre, engine);
      const maximal = executeSlangDFA(pre, dfa, { matchPolicy: "maximal", trace: false });
      expect(resolved.matches.map((m) => `${m.originalStart}-${m.originalEnd}`), text).toEqual(maximal.matches.map((m) => `${m.originalStart}-${m.originalEnd}`));
      compared++;
    }
    expect(compared).toBeGreaterThan(500);
  });

  it("keeps the two engines independent: neither imports the other", () => {
    const regexSources = import.meta.glob(["/src/regex/**/*.ts", "!/src/regex/**/*.test.ts"], { query: "?raw", import: "default", eager: true }) as Record<string, string>;
    const dfaSources = import.meta.glob(["/src/automata/**/*.ts", "!/src/automata/**/*.test.ts"], { query: "?raw", import: "default", eager: true }) as Record<string, string>;
    const importsOf = (sources: Record<string, string>) => Object.values(sources).flatMap((code) => [...code.matchAll(/from\s+["']([^"']+)["']/g)].map((m) => m[1]!));
    const regexImports = importsOf(regexSources);
    expect(Object.keys(regexSources).length).toBeGreaterThan(10);
    expect(regexImports.length).toBeGreaterThan(10);
    expect(regexImports.filter((i) => /automata|dfa/i.test(i))).toEqual([]);
    expect(importsOf(dfaSources).filter((i) => /regex/i.test(i))).toEqual([]);
  });

  it("contains no translation logic and no AI calls", () => {
    const sources = import.meta.glob(["/src/regex/**/*.ts", "!/src/regex/**/*.test.ts"], { query: "?raw", import: "default", eager: true }) as Record<string, string>;
    expect(Object.values(sources).join("\n")).not.toMatch(/fetch\(|XMLHttpRequest|anthropic|openai|translate\(/i);
  });
});

describe("validators detect corruption", () => {
  const fresh = () => buildRegexEngine(dictionary.entries.slice(0, 200));

  it("accepts a good registry", () => {
    expect(validateRegexRegistry(fresh()).valid).toBe(true);
  });

  it("detects wrong counts, duplicate ids, a changed source, an unknown entry id, and a bad version", () => {
    const a = fresh();
    a.registry.totalPatterns += 1;
    expect(validateRegexRegistry(a).checks.find((c) => c.name === "counts")!.passed).toBe(false);

    const b = fresh();
    b.registry.patterns[1]!.patternId = b.registry.patterns[0]!.patternId;
    expect(validateRegexRegistry(b).valid).toBe(false);

    const c = fresh();
    c.registry.patterns[0]!.regexSource = "(?:evil)";
    expect(validateRegexRegistry(c).checks.find((x) => x.name === "regex sources")!.passed).toBe(false);

    const d = fresh();
    d.registry.patterns[0]!.dictionaryEntryIds = ["not-an-entry"];
    expect(validateRegexRegistry(d, { entries: dictionary.entries }).checks.find((x) => x.name === "entry ids")!.passed).toBe(false);

    const e = fresh();
    e.registry.buildVersion = "rx1-tampered";
    expect(validateRegexRegistry(e).checks.find((x) => x.name === "build version")!.passed).toBe(false);
  });

  it("detects an expression that is not in normalised form and a pattern missing from the chunks", () => {
    const a = fresh();
    a.registry.patterns[0]!.normalizedExpression = "Not  Normalised";
    expect(validateRegexRegistry(a).checks.find((c) => c.name === "expressions are normalised")!.passed).toBe(false);
    const b = fresh();
    b.runtime.chunks[0]!.patternIds.pop();
    expect(validateRegexRegistry(b).checks.find((c) => c.name === "chunk coverage")!.passed).toBe(false);
  });

  it("detects a compiled regex that does not recognise its own expression", () => {
    const a = fresh();
    a.runtime.chunks[0]!.scan = /(?!)()/gu; // never matches
    const report = validateRegexRegistry(a);
    expect(report.checks.find((c) => c.name === "each regex recognises its own expression")!.passed).toBe(false);
  });

  it("never throws, even on missing or garbage structures", () => {
    for (const broken of [null, undefined, {}, { registry: { patterns: null } }, { registry: { patterns: [] }, runtime: { chunks: [null] } }]) {
      expect(() => validateRegexRegistry(broken as never)).not.toThrow();
      expect(validateRegexRegistry(broken as never).valid).toBe(false);
    }
    const crashing = fresh();
    (crashing.registry as { patterns: unknown }).patterns = [{ normalizedExpression: 5 }];
    expect(() => validateRegexRegistry(crashing)).not.toThrow();
  });

  it("detects inconsistent results", () => {
    const pre = preprocessText("bro rizz");
    const result = executeSlangRegex(pre, engine);
    expect(validateRegexResult(result, pre).valid).toBe(true);
    const tampered = { ...result, rawMatches: result.rawMatches.map((m, i) => (i === 0 ? { ...m, originalEnd: m.originalEnd! + 1 } : m)) };
    expect(validateRegexResult(tampered, pre).valid).toBe(false);
    expect(validateRegexResult({ ...result, totalMatches: 99 }, pre).valid).toBe(false);
  });
});
