/**
 * Measures preprocessText at 100 / 1,000 / 10,000 / 100,000 characters and on adversarial inputs.
 * Timings are real (median of 5 runs, printed so they can be copied into docs/PHASE_03.md).
 * The assertions are deliberately generous ceilings: they catch accidental quadratic behaviour
 * without failing on a slow machine.
 */
import { describe, expect, it } from "vitest";
import { preprocessText } from "./preprocessingService";

const SENTENCE = "BROOO!! No Cap, THAT outfit is FIRE!!! 🔥 I'm dead 😭 (fr) it's giving main-character energy... Café au lait\n";

function realisticText(length: number): string {
  let out = "";
  while (out.length < length) out += SENTENCE;
  return out.slice(0, length);
}

function medianMs(fn: () => void, runs = 5): number {
  const times: number[] = [];
  for (let i = 0; i < runs; i++) {
    const start = performance.now();
    fn();
    times.push(performance.now() - start);
  }
  return times.sort((a, b) => a - b)[Math.floor(runs / 2)]!;
}

describe("preprocessing performance", () => {
  const lines: string[] = [];

  it.each([100, 1_000, 10_000, 100_000])("%i characters", { timeout: 30_000 }, (size) => {
    const text = realisticText(size);
    let result = preprocessText(text); // warm-up and result for assertions
    const ms = medianMs(() => {
      result = preprocessText(text);
    });
    expect(result.status).toBe("SUCCESS");
    expect(result.tokens.length).toBeGreaterThan(0);
    lines.push(`${String(size).padStart(7)} chars · ${String(result.tokens.length).padStart(6)} tokens · ${ms.toFixed(2).padStart(8)} ms (median of 5)`);
    // 100k characters should take a small fraction of a second; 3 s would mean something went quadratic.
    expect(ms).toBeLessThan(size >= 100_000 ? 3_000 : 500);
    if (size === 100_000) console.log("\n" + lines.join("\n"));
  });

  it.each([
    ["100k apostrophe-separated letters (a'a'a'…)", "a'".repeat(50_000)],
    ["100k apostrophes", "'".repeat(100_000)],
    ["100k letters, no spaces", "a".repeat(100_000)],
    ["100k punctuation", "!?,.-".repeat(20_000)],
    ["50k emoji", "🔥".repeat(50_000)],
    ["50k zero-width joiners after an emoji", "👨" + "‍".repeat(50_000)],
    ["100k combining marks after a letter", "e" + "́".repeat(100_000)],
    ["20k keycap-like digits", "1️".repeat(20_000)],
  ])("does not blow up on: %s", { timeout: 30_000 }, (_name, text) => {
    const ms = medianMs(() => preprocessText(text), 3);
    expect(ms).toBeLessThan(3_000);
  });
});
