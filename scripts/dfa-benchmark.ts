/**
 * DFA benchmark on SYNTHETIC dictionaries (never mixed into the real one), run in plain Node.
 *   npm run bench:dfa
 * Reports real measurements from this machine: build time, state and edge counts, run time for a 10,000-token
 * sentence (with and without trace), and heap growth around the build (needs --expose-gc, which the script sets).
 */
import { buildSlangDFA } from "../src/automata/dfa/index.ts";
import { executeDFA } from "../src/automata/dfa/core/dfaExecutor.ts";
import { validateAutomaton } from "../src/automata/dfa/core/dfaValidator.ts";
import { preprocessText } from "../src/preprocessing/index.ts";
import { syntheticEntries, syntheticSentence } from "../src/test/dfaFixtures.ts";

const gc = (globalThis as { gc?: () => void }).gc;
const median = (fn: () => void, runs: number) => {
  const times: number[] = [];
  for (let i = 0; i < runs; i++) {
    const t = performance.now();
    fn();
    times.push(performance.now() - t);
  }
  return times.sort((a, b) => a - b)[Math.floor(runs / 2)]!;
};
const mb = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;

console.log(`Node ${process.version} · ${process.platform} ${process.arch} · garbage collector ${gc ? "exposed" : "NOT exposed (heap numbers omitted)"}`);
console.log("patterns | build ms | states | edges | accepting | heap after build | 10k tokens run ms | with trace ms | occurrences | validation ms");

for (const count of [100, 1_000, 10_000, 100_000]) {
  const entries = syntheticEntries(count);
  const pre = preprocessText(syntheticSentence(count, 10_000).join(" "));

  gc?.();
  const before = process.memoryUsage().heapUsed;
  const dfa = buildSlangDFA(entries);
  gc?.();
  const after = process.memoryUsage().heapUsed;

  const build = median(() => buildSlangDFA(entries), count >= 100_000 ? 1 : 5);
  let result = executeDFA(pre, dfa, { trace: false });
  const run = median(() => (result = executeDFA(pre, dfa, { trace: false })), 7);
  const traced = median(() => executeDFA(pre, dfa, { trace: true }), 7);

  let validation = "not run";
  if (count <= 10_000) {
    const t = performance.now();
    const report = validateAutomaton(dfa, { entries });
    validation = `${(performance.now() - t).toFixed(0)} (${report.valid ? "valid" : "INVALID"})`;
  }
  console.log(
    `${String(count).padStart(8)} | ${build.toFixed(1).padStart(8)} | ${String(dfa.stats.stateCount).padStart(6)} | ${String(dfa.stats.transitionCount).padStart(5)} | ${String(dfa.stats.acceptingStateCount).padStart(9)} | ${gc ? mb(after - before).padStart(16) : "n/a".padStart(16)} | ${run.toFixed(2).padStart(17)} | ${traced.toFixed(2).padStart(13)} | ${String(result.candidateMatches).padStart(11)} | ${validation}`,
  );
}
