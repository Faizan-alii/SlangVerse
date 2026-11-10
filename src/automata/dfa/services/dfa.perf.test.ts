/**
 * Measures construction and execution on SYNTHETIC dictionaries (never mixed into the real one).
 * Timings are real, measured here, and printed so they can be copied into docs/PHASE_04.md.
 * Assertions are generous ceilings that catch accidental quadratic behaviour on any machine.
 */
import { describe, expect, it } from "vitest";
import { buildSlangDFA } from "../index";
import { executeDFA } from "../core/dfaExecutor";
import { validateAutomaton } from "../core/dfaValidator";
import { preprocessText } from "../../../preprocessing";
import { syntheticEntries, syntheticSentence } from "../../../test/dfaFixtures";

const median = (fn: () => void, runs = 3) => {
  const times: number[] = [];
  for (let i = 0; i < runs; i++) {
    const start = performance.now();
    fn();
    times.push(performance.now() - start);
  }
  return times.sort((a, b) => a - b)[Math.floor(runs / 2)]!;
};

describe("DFA scale (synthetic patterns)", () => {
  const lines: string[] = [];
  const SENTENCE_TOKENS = 10_000;

  it.each([100, 1_000, 10_000, 100_000])("%i patterns", { timeout: 120_000 }, (count) => {
    const entries = syntheticEntries(count);
    const dfa = buildSlangDFA(entries);
    const pre = preprocessText(syntheticSentence(count, SENTENCE_TOKENS).join(" "));
    expect(pre.tokens).toHaveLength(SENTENCE_TOKENS);

    const buildMs = median(() => buildSlangDFA(entries), count >= 100_000 ? 1 : 3);
    let result = executeDFA(pre, dfa, { trace: false });
    const execMs = median(() => {
      result = executeDFA(pre, dfa, { trace: false });
    });
    const traceMs = median(() => executeDFA(pre, dfa, { trace: true }));

    expect(dfa.stats.patternCount).toBe(count);
    expect(dfa.stats.stateCount).toBe(dfa.stats.transitionCount + 1);
    expect(result.totalTokensProcessed).toBe(SENTENCE_TOKENS);
    lines.push(
      `${String(count).padStart(7)} patterns · build ${buildMs.toFixed(1).padStart(8)} ms · ${String(dfa.stats.stateCount).padStart(7)} states · ${String(dfa.stats.transitionCount).padStart(7)} edges · ${String(dfa.stats.acceptingStateCount).padStart(7)} accepting · ${SENTENCE_TOKENS} tokens: run ${execMs.toFixed(2).padStart(7)} ms (${traceMs.toFixed(2)} ms with trace) · ${result.candidateMatches} occurrences`,
    );
    // Linear-time behaviour: 10,000 tokens must take a small fraction of a second even with 100,000 patterns.
    expect(execMs).toBeLessThan(1_000);
    expect(buildMs).toBeLessThan(60_000);
    if (count === 100_000) console.log("\n" + lines.join("\n"));
  });

  it("validates a 10,000-pattern synthetic automaton completely", { timeout: 120_000 }, () => {
    const entries = syntheticEntries(10_000);
    const dfa = buildSlangDFA(entries);
    const start = performance.now();
    const report = validateAutomaton(dfa, { entries });
    console.log(`validation of 10,000 synthetic patterns: ${(performance.now() - start).toFixed(0)} ms`);
    expect(report.errors).toEqual([]);
    expect(report.valid).toBe(true);
  });
});
