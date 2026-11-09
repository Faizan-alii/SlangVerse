/**
 * Performance check with synthetic data. Synthetic entries exist only here, never in the real dataset.
 * Prints timings so they can be recorded in docs/PHASE_02.md; asserts generous upper bounds so the
 * test catches regressions without being flaky on slow machines.
 */
import { describe, expect, it } from "vitest";
import { createDictionary } from "./slangRepository";
import { DEFAULT_QUERY, queryDictionary } from "./slangFilters";
import type { FileInput } from "../../data/slang/slang.schema";

const SYLLABLES = ["ri", "zz", "no", "ca", "su", "de", "lu", "sl", "ay", "mi", "fi", "re", "go", "at", "bu", "ss", "in", "ky"];
const WORDS = ["charm", "average", "suspicious", "excellent", "friend", "game", "online", "funny", "honest", "money", "party", "music"];

function syntheticFiles(count: number): FileInput[] {
  const entries = Array.from({ length: count }, (_, i) => {
    let n = i;
    let term = "";
    do {
      term += SYLLABLES[n % SYLLABLES.length];
      n = Math.floor(n / SYLLABLES.length);
    } while (n > 0);
    return {
      term: `${term}${i % 3 === 0 ? " " + SYLLABLES[i % 7] : ""}`,
      id: `syn-${i}`,
      meaning: `Synthetic ${WORDS[i % WORDS.length]} and ${WORDS[(i * 7) % WORDS.length]} entry ${i}.`,
      pos: "noun",
      examples: [`Example ${i}.`],
      alt: i % 5 === 0 ? [`${term}x`] : undefined,
    };
  });
  return [{ file: "synthetic.json", category: "gen-z", entries }];
}

function time<T>(fn: () => T): { ms: number; value: T } {
  const start = performance.now();
  const value = fn();
  return { ms: performance.now() - start, value };
}

describe("search performance (synthetic data)", () => {
  const results: string[] = [];

  // 100k builds take a few seconds under jsdom, so this test gets a longer timeout than the 5s default.
  it.each([100, 1_000, 10_000, 100_000])("handles %i entries", { timeout: 30_000 }, (size) => {
    const files = syntheticFiles(size);
    const build = time(() => createDictionary(files));
    const dict = build.value;
    expect(dict.entries).toHaveLength(size);

    const queries = ["ri", "rizz", "suspicious", "charm average", "no ca", "zzzzzz", ""];
    const timings = queries.map((text) => time(() => queryDictionary(dict, { ...DEFAULT_QUERY, text })).ms);
    const worst = Math.max(...timings);
    const avg = timings.reduce((a, b) => a + b, 0) / timings.length;
    results.push(`${String(size).padStart(7)} entries · build ${build.ms.toFixed(0).padStart(5)} ms · query avg ${avg.toFixed(2)} ms · worst ${worst.toFixed(2)} ms`);

    // Generous ceilings: typing must stay responsive even at 100k entries.
    expect(worst).toBeLessThan(size >= 100_000 ? 400 : 100);
    if (size === 100_000) console.log("\n" + results.join("\n"));
  });
});
