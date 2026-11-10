import { describe, expect, it } from "vitest";
import { buildRegexEngine, executeSlangRegex, validateRegexRegistry, validateRegexResult } from "../index";
import { preprocessText } from "../../preprocessing";
import { syntheticEntries, syntheticSentence } from "../../test/regexFixtures";

// Synthetic dictionaries only: never mixed into the real one. Thresholds are loose guards against a collapse, not
// the headline numbers; `npm run bench:regex` prints the real measurements.
describe("scale: synthetic patterns", () => {
  it.each([100, 1_000, 10_000])("builds and runs %i patterns", (count) => {
    const entries = syntheticEntries(count);
    const started = performance.now();
    const engine = buildRegexEngine(entries);
    const buildMs = performance.now() - started;

    const { registry, report } = engine;
    expect(registry.totalPatterns).toBe(registry.validPatterns + registry.invalidPatterns);
    expect(registry.invalidPatterns).toBe(0);
    expect(registry.totalPatterns).toBeGreaterThan(count * 0.5); // some synthetic entries repeat the same words
    expect(report.chunkCount).toBe(Math.ceil(registry.totalPatterns / report.chunkSize));
    expect(buildMs).toBeLessThan(8000);

    const pre = preprocessText(syntheticSentence(count, 2_000).join(" "));
    const result = executeSlangRegex(pre, engine);
    expect(result.status).toBe("MATCH_FOUND");
    expect(validateRegexResult(result, pre).issues).toEqual([]);
    expect(result.executionMilliseconds).toBeLessThan(15_000);
  });

  it("builds 100,000 synthetic entries, records the counts, and still answers short sentences quickly", () => {
    const entries = syntheticEntries(100_000);
    const started = performance.now();
    const engine = buildRegexEngine(entries);
    const buildMs = performance.now() - started;
    expect(engine.registry.validPatterns + engine.registry.invalidPatterns).toBe(engine.registry.totalPatterns);
    expect(engine.registry.invalidPatterns).toBe(0);
    expect(engine.registry.totalPatterns).toBeGreaterThan(50_000);
    expect(buildMs).toBeLessThan(30_000);

    const pre = preprocessText(syntheticSentence(100_000, 12).join(" "));
    executeSlangRegex(pre, engine); // first run compiles lazily inside V8
    const result = executeSlangRegex(pre, engine);
    expect(result.status).not.toBe("INVALID_INPUT");
    expect(result.executionMilliseconds).toBeLessThan(2_000);
    expect(validateRegexResult(result, pre).issues).toEqual([]);
  }, 60_000);

  it("gives the same matches for every chunk size", () => {
    const entries = syntheticEntries(600);
    const pre = preprocessText(syntheticSentence(600, 400).join(" "));
    const shape = (chunkSize: number) =>
      executeSlangRegex(pre, buildRegexEngine(entries, { chunkSize }), { overlapPolicy: "all" }).rawMatches.map((m) => `${m.startTokenIndex}-${m.endTokenIndex}:${m.dictionaryEntryIds.join("+")}`);
    const reference = shape(256);
    expect(reference.length).toBeGreaterThan(50);
    for (const size of [3, 7, 64, 1024, 5000]) expect(shape(size), `chunk size ${size}`).toEqual(reference);
  }, 30_000);

  it("validates a 10,000-pattern registry", () => {
    const engine = buildRegexEngine(syntheticEntries(10_000));
    const report = validateRegexRegistry(engine, { entries: syntheticEntries(10_000) });
    expect(report.issues).toEqual([]);
    expect(report.valid).toBe(true);
  }, 30_000);
});
