import { describe, expect, it } from "vitest";
import {
  buildRegexEngine,
  clearRegexEngineCache,
  executeSlangRegex,
  getRegexEngine,
  rebuildRegexEngine,
  recognizeSlangRegex,
  regexEngineCacheSize,
  resolveOverlaps,
  validateRegexResult,
  buildPatternSource,
} from "../index";
import type { OverlapPolicy, RegexExecutionOptions, RegexMatch } from "../types";
import { preprocessText } from "../../preprocessing";
import { entry } from "../../test/regexFixtures";

const engine = buildRegexEngine([
  entry("bet", "bet"),
  entry("bro", "bro"),
  entry("rizz", "rizz", ["riz"]),
  entry("no-cap", "no cap", ["nocap"]),
  entry("sus", "sus"),
  entry("slay", "slay"),
  entry("main", "main"),
  entry("main-character", "main character"),
  entry("main-character-energy", "main character energy"),
  entry("can", "can"),
  entry("cafe", "café"),
  entry("bro-bro", "bro bro"),
]);

const run = (text: string, options?: RegexExecutionOptions) => recognizeSlangRegex(text, engine, options).execution;
const found = (text: string, options?: RegexExecutionOptions) => run(text, options).matches.map((m) => m.matchedText);
const ids = (text: string) => run(text).matches.flatMap((m) => m.dictionaryEntryIds);

describe("Unicode boundaries: bet", () => {
  it.each(["bet", "BET", "Bet", "bet!", "bet.", "bet?", "bet,", "(bet)", '"bet"', "'bet'", "bet bet", "yes bet", "bet yes", "bet\n", "bet-good", "good-bet"])("matches in %j", (text) => {
    expect(ids(text)).toContain("bet");
  });

  it.each(["better", "alphabet", "abet", "bets", "bet2", "2bet", "abc123bet", "bétt", "ébet", "bet٣", "bettor", "carpet"])("does NOT match in %j", (text) => {
    expect(ids(text)).not.toContain("bet");
  });

  it("keeps the original capitalisation in matchedText", () => {
    expect(found("BET")).toEqual(["BET"]);
    expect(found("Bet!")).toEqual(["Bet"]);
  });

  it("handles start and end of the sentence, and single-word input", () => {
    expect(found("bet")).toEqual(["bet"]);
    expect(found("yes bet")).toEqual(["bet"]);
    expect(found("bet yes")).toEqual(["bet"]);
  });

  it("does not match a word inside a contraction ('can' vs \"can't\")", () => {
    expect(ids("can't")).not.toContain("can");
    expect(ids("I can do it")).toContain("can");
    expect(ids("can’t")).not.toContain("can"); // typographic apostrophe
  });

  it("matches Unicode letters as whole words only", () => {
    expect(found("CAFÉ!")).toEqual(["CAFÉ"]);
    expect(ids("cafés")).not.toContain("cafe");
    expect(ids("café au lait")).toContain("cafe"); // decomposed é is still the same word
  });

  it("raw boundary rules: underscore, digits and letters glue words together; spaces, punctuation and hyphens do not", () => {
    const re = new RegExp(buildPatternSource(["bet"]), "u");
    for (const glued of ["bet_x", "x_bet", "bet1", "1bet", "better", "abet", "bet's", "bé́t"]) expect(re.test(glued), glued).toBe(false);
    for (const free of ["bet", " bet ", "(bet)", "bet-x", "x-bet", "bet.", "bet!", "bet,", "«bet»", "bet\n"]) expect(re.test(free), free).toBe(true);
  });

  it("after Phase 03, underscores and hyphens are separators, so they do not glue", () => {
    expect(ids("bet_good")).toContain("bet");
    expect(ids("bet-good")).toContain("bet");
  });
});

describe("multi-word patterns", () => {
  it.each(["no cap", "No Cap", "NO CAP", "no   cap", "no\ncap", "no\t\tcap", "no\r\n cap"])("matches %j", (text) => {
    expect(ids(text)).toContain("no-cap");
    expect(found(text)).toEqual([text]);
  });

  it("matches the alternative spelling to the same entry", () => {
    expect(ids("nocap")).toEqual(["no-cap"]);
    expect(ids("riz")).toEqual(["rizz"]);
  });

  it("does not match partial or glued multi-word text", () => {
    for (const text of ["no", "cap", "no capital", "know cap", "no caps", "nocaps"]) expect(ids(text), text).not.toContain("no-cap");
  });

  it("matches across punctuation, because Phase 03 drops punctuation (documented limitation)", () => {
    const result = run("I said no. Cap is a type of hat.");
    expect(result.matches.map((m) => m.dictionaryEntryIds[0])).toContain("no-cap");
  });
});

describe("repeats and every occurrence", () => {
  it("reports each occurrence as its own match", () => {
    const result = run("bro bro bro");
    expect(result.rawMatches.filter((m) => m.normalizedPattern === "bro")).toHaveLength(3);
    // With the longer "bro bro" pattern in the registry, 'maximal' hides the single "bro"s that lie inside it.
    expect(run("bro bro bro", { overlapPolicy: "all" }).matches.filter((m) => m.normalizedPattern === "bro")).toHaveLength(3);
    const only = buildRegexEngine([entry("bro", "bro")]);
    const plain = recognizeSlangRegex("bro bro bro", only).execution;
    expect(plain.matches.map((m) => [m.originalStart, m.originalEnd])).toEqual([[0, 3], [4, 7], [8, 11]]);
  });

  it("finds overlapping occurrences of the same multi-word pattern", () => {
    const result = run("bro bro bro", { overlapPolicy: "all" });
    const pairs = result.matches.filter((m) => m.normalizedPattern === "bro bro");
    expect(pairs.map((m) => [m.startTokenIndex, m.endTokenIndex])).toEqual([[0, 1], [1, 2]]);
  });

  it("finds repeated phrases at different places", () => {
    const result = run("no cap no cap");
    expect(result.matches.map((m) => [m.originalStart, m.originalEnd])).toEqual([[0, 6], [7, 13]]);
  });
});

describe("overlap resolution", () => {
  it("prefers the longest when matches are fully contained (main / main character / main character energy)", () => {
    const result = run("Main character energy");
    expect(result.rawMatches.map((m) => m.normalizedPattern)).toEqual(["main character energy", "main character", "main"]);
    expect(result.matches.map((m) => m.normalizedPattern)).toEqual(["main character energy"]);
    expect(result.totalMatches).toBe(1);
  });

  it("falls back to the shorter pattern when the longer one is not there", () => {
    expect(run("main character").matches.map((m) => m.normalizedPattern)).toEqual(["main character"]);
    expect(run("main event").matches.map((m) => m.normalizedPattern)).toEqual(["main"]);
    expect(run("main character moment").matches.map((m) => m.normalizedPattern)).toEqual(["main character"]);
  });

  it("is configurable and keeps raw matches for later phases", () => {
    const text = "Main character energy";
    const all = run(text, { overlapPolicy: "all" });
    expect(all.matches).toHaveLength(3);
    expect(all.overlapPolicy).toBe("all");
    const strict = run(text, { overlapPolicy: "non-overlapping" });
    expect(strict.matches.map((m) => m.normalizedPattern)).toEqual(["main character energy"]);
    for (const policy of ["all", "maximal", "non-overlapping"] as OverlapPolicy[]) expect(run(text, { overlapPolicy: policy }).rawMatches).toHaveLength(3);
  });

  it("keeps independent and partially overlapping matches under 'maximal'", () => {
    const e = buildRegexEngine([entry("a", "ab cd"), entry("b", "cd ef"), entry("c", "cd")]);
    const result = recognizeSlangRegex("ab cd ef", e).execution;
    expect(result.matches.map((m) => m.normalizedPattern)).toEqual(["ab cd", "cd ef"]); // "cd" is inside both
    expect(result.rawMatches).toHaveLength(3);
    expect(recognizeSlangRegex("ab cd ef", e, { overlapPolicy: "non-overlapping" }).execution.matches.map((m) => m.normalizedPattern)).toEqual(["ab cd"]);
  });

  describe("resolveOverlaps on its own", () => {
    const m = (start: number, end: number, id = `${start}-${end}`): RegexMatch => ({
      matchedText: "x", normalizedPattern: id, patternId: id, dictionaryEntryIds: [id], sources: [],
      normalizedStart: start, normalizedEnd: end, startTokenIndex: 0, endTokenIndex: 0,
    });
    it("drops contained matches, keeps partial overlaps and disjoint ones", () => {
      const input = [m(0, 3), m(0, 10), m(2, 5), m(8, 12), m(20, 25)];
      expect(resolveOverlaps(input, "maximal").map((x) => x.patternId)).toEqual(["0-10", "8-12", "20-25"]);
      expect(resolveOverlaps(input, "all")).toHaveLength(5);
      expect(resolveOverlaps(input, "non-overlapping").map((x) => x.patternId)).toEqual(["0-10", "20-25"]);
    });
    it("handles empty input, does not modify its argument, and keeps equal ranges", () => {
      expect(resolveOverlaps([])).toEqual([]);
      const input = [m(5, 9, "b"), m(0, 3, "a")];
      const copy = [...input];
      resolveOverlaps(input);
      expect(input).toEqual(copy);
      expect(resolveOverlaps([m(0, 4, "x"), m(0, 4, "y")], "maximal")).toHaveLength(2);
    });
  });
});

describe("punctuation", () => {
  it("matches slang next to punctuation and reports the word without it", () => {
    expect(found("rizz!")).toEqual(["rizz"]);
    expect(found("sus?")).toEqual(["sus"]);
    expect(found("(slay)")).toEqual(["slay"]);
    expect(found("no cap, bro!")).toEqual(["no cap", "bro"]);
    expect(found('"slay," she said')).toEqual(["slay"]);
  });

  it("gives exact positions for punctuated text", () => {
    const r = run("(slay)");
    expect([r.matches[0]!.originalStart, r.matches[0]!.originalEnd]).toEqual([1, 5]);
    const s = run("no cap, bro!");
    expect(s.matches.map((m) => [m.originalStart, m.originalEnd])).toEqual([[0, 6], [8, 11]]);
  });
});

describe("positions", () => {
  it("maps matches to token indexes and original offsets through Phase 03 token positions", () => {
    const text = "Bro, your rizz is strong, no cap!";
    const result = run(text);
    expect(result.matches.map((m) => [m.matchedText, m.startTokenIndex, m.endTokenIndex, m.originalStart, m.originalEnd])).toEqual([
      ["Bro", 0, 0, 0, 3],
      ["rizz", 2, 2, 10, 14],
      ["no cap", 5, 6, 26, 32],
    ]);
    for (const m of result.matches) expect(text.slice(m.originalStart!, m.originalEnd!)).toBe(m.matchedText);
    expect(result.matches[1]!.normalizedStart).toBe(9); // "bro your rizz …": r of rizz
  });

  it("is correct for repeated words, not just the first occurrence", () => {
    const result = run("sus sus Sus");
    expect(result.matches.map((m) => [m.originalStart, m.originalEnd, m.matchedText])).toEqual([[0, 3, "sus"], [4, 7, "sus"], [8, 11, "Sus"]]);
  });

  it("uses UTF-16 offsets for text with emoji and astral characters", () => {
    const text = "😀 bro 🎉 rizz";
    const result = run(text);
    expect(result.matches.map((m) => [m.matchedText, m.originalStart, m.originalEnd])).toEqual([["bro", 3, 6], ["rizz", 10, 14]]);
    for (const m of result.matches) expect(text.slice(m.originalStart!, m.originalEnd!)).toBe(m.matchedText);
  });

  it("keeps the user's own spacing and newlines inside a multi-word match", () => {
    const result = run("a no \n  cap b");
    expect(result.matches[0]!.matchedText).toBe("no \n  cap");
    expect([result.matches[0]!.originalStart, result.matches[0]!.originalEnd]).toEqual([2, 11]);
  });

  it("returns matches ordered by original position", () => {
    for (const text of ["rizz bro sus no cap", "main character energy bro rizz", "sus sus bet bet slay"]) {
      const starts = run(text).matches.map((m) => m.originalStart!);
      expect(starts).toEqual([...starts].sort((a, b) => a - b));
    }
  });

  it("validates its own results", () => {
    for (const text of ["Bro, your rizz is strong, no cap!", "Main character energy", "😀 bro 🎉 rizz", "no   cap"]) {
      const pre = preprocessText(text);
      const report = validateRegexResult(executeSlangRegex(pre, engine), pre);
      expect(report.issues, text).toEqual([]);
      expect(report.valid).toBe(true);
    }
  });

  it("reports unavailable original offsets with a warning instead of inventing them", () => {
    const pre = preprocessText("bro");
    pre.tokenDetails[0] = { ...pre.tokenDetails[0]!, normalizedStart: 40, normalizedEnd: 43 };
    const result = executeSlangRegex(pre, engine);
    expect(result.status).toBe("MATCH_FOUND");
    expect(result.matches[0]!.originalStart).toBeUndefined();
    expect(result.matches[0]!.originalEnd).toBeUndefined();
    expect(result.matches[0]!.matchedText).toBe("bro"); // normalised fallback
    expect(result.warnings.join(" ")).toMatch(/could not be mapped/);
  });
});

describe("no match and statuses", () => {
  it("returns NO_MATCH with counts for ordinary sentences", () => {
    const result = run("the quick brown fox jumps");
    expect(result.status).toBe("NO_MATCH");
    expect(result.matches).toEqual([]);
    expect(result.rawMatches).toEqual([]);
    expect(result.totalTokensProcessed).toBe(5);
    expect(result.totalPatternsChecked).toBe(engine.registry.validPatterns);
    expect(result.totalPatternsMatched).toBe(0);
  });

  it("returns MATCH_FOUND with consistent counts", () => {
    const result = run("bro rizz bro");
    expect(result.status).toBe("MATCH_FOUND");
    expect(result.totalMatches).toBe(3);
    expect(result.totalPatternsMatched).toBe(2); // bro and rizz are two distinct patterns
    expect(result.executionMilliseconds).toBeGreaterThanOrEqual(0);
  });

  it("treats empty, blank and word-less input as EMPTY_INPUT", () => {
    for (const text of ["", "   ", "\n\t", "😀🎉", "!!! ???"]) {
      const result = run(text);
      expect(result.status, JSON.stringify(text)).toBe("EMPTY_INPUT");
      expect(result.matches).toEqual([]);
    }
  });
});

describe("error handling: never throws", () => {
  it("rejects non-text and malformed input as INVALID_INPUT", () => {
    expect(executeSlangRegex(preprocessText(123 as unknown as string), engine).status).toBe("INVALID_INPUT");
    expect(executeSlangRegex(null as never, engine).status).toBe("INVALID_INPUT");
    expect(executeSlangRegex({} as never, engine).status).toBe("INVALID_INPUT");
    expect(executeSlangRegex("bro" as never, engine).status).toBe("INVALID_INPUT");
    const pre = preprocessText("bro rizz");
    expect(executeSlangRegex({ ...pre, normalizedText: "something else" }, engine).status).toBe("INVALID_INPUT");
    expect(executeSlangRegex({ ...pre, tokenDetails: [] }, engine).status).toBe("INVALID_INPUT");
  });

  it("rejects a missing or damaged registry", () => {
    const pre = preprocessText("bro");
    for (const broken of [null, undefined, {}, { registry: {}, runtime: {} }, { ...engine, runtime: { chunks: [], byExpression: [] } }]) {
      const result = executeSlangRegex(pre, broken as never);
      expect(result.status).toBe("INVALID_INPUT");
      expect(result.warnings[0]).toMatch(/registry/);
    }
  });

  it("returns a structured error if a regex throws while running", () => {
    const broken = buildRegexEngine([entry("a", "bro")]);
    broken.runtime.chunks[0]!.scan = { exec: () => { throw new Error("boom"); }, set lastIndex(_v: number) {}, get lastIndex() { return 0; } } as unknown as RegExp;
    const result = recognizeSlangRegex("bro", broken).execution;
    expect(result.status).toBe("INVALID_INPUT");
    expect(result.warnings[0]).toMatch(/boom/);
  });

  it("treats user input as text, never as a regex", () => {
    for (const text of ["(a+)+$", ".* bro", "[bro", "bro|sus", "\\bbro\\b", "(?<=x)bro", "{1,}"]) {
      expect(() => run(text), text).not.toThrow();
    }
    expect(found(".* bro [")).toEqual(["bro"]);
    expect(found("bro|sus")).toEqual(["bro", "sus"]); // "|" is a separator, not alternation
    expect(run(".*").status).toBe("EMPTY_INPUT");
  });

  it("caps raw matches and says so", () => {
    const result = run("bro ".repeat(5000), { maxMatches: 1000 });
    expect(result.rawMatches).toHaveLength(1000);
    expect(result.warnings.join(" ")).toMatch(/safety cap/);
  });

  it("resets regex state between requests", () => {
    const first = run("rizz bro no cap");
    run("sus sus sus");
    const again = run("rizz bro no cap");
    expect(again.matches.map((m) => m.matchedText)).toEqual(first.matches.map((m) => m.matchedText));
    for (const chunk of engine.runtime.chunks) {
      expect(chunk.scan.lastIndex).toBe(0);
      expect(chunk.sticky().lastIndex).toBe(0);
    }
  });

  it("handles very long input in linear time and does not backtrack catastrophically", () => {
    const filler = "a ".repeat(100_000); // 200,000 characters, no slang
    const started = performance.now();
    expect(run(filler).status).toBe("NO_MATCH");
    expect(run("a".repeat(200_000)).status).toBe("NO_MATCH"); // one 200,000-letter token
    expect(run(("no " + "x ".repeat(10)).repeat(2000)).status).toBe("NO_MATCH"); // many near-misses of "no cap"
    expect(performance.now() - started).toBeLessThan(4000);
  });
});

describe("compile failures are recorded, not hidden", () => {
  const entries = [entry("g1", "good one"), entry("b", "badword"), entry("g2", "good two"), entry("g3", "fine")];
  const failing = (source: string, flags: string) => {
    if (source.includes("badword")) throw new SyntaxError("simulated invalid regular expression");
    return new RegExp(source, flags);
  };

  it("splits a failing chunk, keeps the good patterns and marks the bad one invalid", () => {
    const built = buildRegexEngine(entries, { chunkSize: 4, compile: failing });
    expect(built.registry.totalPatterns).toBe(4);
    expect(built.registry.validPatterns).toBe(3);
    expect(built.registry.invalidPatterns).toBe(1);
    expect(built.report.splitChunks).toBeGreaterThanOrEqual(1);
    expect(built.report.compileFailures).toEqual([{ patternId: expect.any(String), normalizedExpression: "badword", error: "simulated invalid regular expression" }]);
    const bad = built.registry.patterns.find((p) => p.normalizedExpression === "badword")!;
    expect(bad.valid).toBe(false);
    expect(bad.error).toMatch(/simulated/);
    const result = recognizeSlangRegex("badword good one fine", built).execution;
    expect(result.matches.map((m) => m.normalizedPattern)).toEqual(["good one", "fine"]);
    expect(result.warnings.join(" ")).toMatch(/1 pattern\(s\) are invalid/);
    expect(result.totalPatternsChecked).toBe(3);
  });

  it("survives every pattern failing, and a compiler that returns the wrong thing", () => {
    const none = buildRegexEngine(entries, { compile: () => { throw new Error("nope"); } });
    expect(none.registry.validPatterns).toBe(0);
    expect(none.registry.invalidPatterns).toBe(4);
    expect(recognizeSlangRegex("good one", none).execution.status).toBe("NO_MATCH");
    const wrong = buildRegexEngine(entries, { compile: () => "not a regex" as unknown as RegExp });
    expect(wrong.registry.invalidPatterns).toBe(4);
  });
});

describe("registry caching", () => {
  it("builds once per dictionary and reuses the compiled engine", () => {
    clearRegexEngineCache();
    let compiles = 0;
    const counting = (source: string, flags: string) => (compiles++, new RegExp(source, flags));
    const dictionary = { entries: [entry("a", "bro"), entry("b", "sus")] };
    const first = getRegexEngine(dictionary, { compile: counting });
    const afterFirst = compiles;
    expect(afterFirst).toBeGreaterThan(0);
    for (let i = 0; i < 20; i++) recognizeSlangRegex("bro sus", getRegexEngine(dictionary, { compile: counting }));
    expect(getRegexEngine(dictionary, { compile: counting })).toBe(first);
    expect(compiles).toBe(afterFirst); // no recompilation per sentence
  });

  it("rebuilds explicitly, and a different dictionary or option never gets a stale engine", () => {
    clearRegexEngineCache();
    const a = { entries: [entry("a", "bro")] };
    const first = getRegexEngine(a);
    const rebuilt = rebuildRegexEngine(a);
    expect(rebuilt).not.toBe(first);
    expect(rebuilt.registry.buildVersion).toBe(first.registry.buildVersion);
    expect(getRegexEngine(a)).toBe(rebuilt);
    const b = { entries: [entry("a", "bro"), entry("b", "sus")] };
    expect(getRegexEngine(b)).not.toBe(rebuilt);
    expect(getRegexEngine(b).registry.totalPatterns).toBe(2);
    expect(getRegexEngine(a, { includeAlternativeSpellings: false })).not.toBe(rebuilt);
  });

  it("is bounded", () => {
    clearRegexEngineCache();
    for (let i = 0; i < 10; i++) getRegexEngine({ entries: [entry(`e${i}`, `word${i}`)] });
    expect(regexEngineCacheSize()).toBeLessThanOrEqual(4);
    clearRegexEngineCache();
    expect(regexEngineCacheSize()).toBe(0);
  });
});
