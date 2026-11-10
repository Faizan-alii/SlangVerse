/**
 * Regex engine benchmark on SYNTHETIC dictionaries (never mixed into the real one), run in plain Node.
 *   npm run bench:regex                  scale table + chunk-size comparison
 *   npm run bench:regex -- --max 10000   skip the larger sizes
 * Reports real measurements from this machine: pattern generation time, compile time, valid and invalid counts,
 * execution time for a 10,000-token sentence, match collection time, and heap growth around the build.
 * A size is only reported if it actually ran; nothing is extrapolated.
 */
import { buildRegexEngine, executeSlangRegex } from "../src/regex/index.ts";
import { preprocessText } from "../src/preprocessing/index.ts";
import { syntheticEntries, syntheticSentence } from "../src/test/dfaFixtures.ts";

const gc = (globalThis as { gc?: () => void }).gc;
const maxFlag = process.argv.indexOf("--max");
const maxCount = maxFlag >= 0 ? Number(process.argv[maxFlag + 1]) : Infinity;
/** First run (V8 compiles each regex to native code lazily, so it is slower) and the median of the next `warmRuns` runs. */
function measure<T>(fn: () => T, warmRuns: number): { cold: number; warm: number; result: T } {
  let t = performance.now();
  let result = fn();
  const cold = performance.now() - t;
  const times: number[] = [];
  for (let i = 0; i < warmRuns; i++) {
    t = performance.now();
    result = fn();
    times.push(performance.now() - t);
  }
  times.sort((a, b) => a - b);
  return { cold, warm: times.length ? times[Math.floor(times.length / 2)]! : cold, result };
}
const mb = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;
const pad = (value: string | number, width: number) => String(value).padStart(width);

console.log(`Node ${process.version} · ${process.platform} ${process.arch} · garbage collector ${gc ? "exposed" : "NOT exposed (heap numbers omitted)"}`);
console.log("\n== Scale (default chunk size) ==");
console.log("entries | extract ms | generate ms | compile ms | total ms | distinct valid | invalid | chunks | heap after build | 10k tokens: first run ms | warm run ms | raw hits | 12-token sentence ms");

for (const count of [100, 1_000, 10_000, 100_000]) {
  if (count > maxCount) {
    console.log(`${pad(count, 8)} | skipped (--max ${maxCount})`);
    continue;
  }
  const entries = syntheticEntries(count);
  const pre = preprocessText(syntheticSentence(count, 10_000).join(" "));

  gc?.();
  const before = process.memoryUsage().heapUsed;
  const engine = buildRegexEngine(entries);
  gc?.();
  const after = process.memoryUsage().heapUsed;
  const t = engine.report.timings;

  const runs = count >= 100_000 ? 2 : 5;
  const { cold, warm, result } = measure(() => executeSlangRegex(pre, engine), runs);
  const short = preprocessText(syntheticSentence(count, 12).join(" "));
  const shortRun = measure(() => executeSlangRegex(short, engine), 20).warm;
  console.log(
    `${pad(count, 8)} | ${pad(t.extractMilliseconds.toFixed(1), 10)} | ${pad(t.generateMilliseconds.toFixed(1), 11)} | ${pad(t.compileMilliseconds.toFixed(1), 10)} | ${pad(t.totalMilliseconds.toFixed(1), 8)} | ${pad(engine.registry.validPatterns, 5)} | ${pad(engine.registry.invalidPatterns, 7)} | ${pad(engine.report.chunkCount, 6)} | ${pad(gc ? mb(after - before) : "n/a", 16)} | ${pad(cold.toFixed(1), 24)} | ${pad(warm.toFixed(1), 11)} | ${pad(result.rawMatches.length, 8)} | ${shortRun.toFixed(2)}`,
  );
}

console.log("\n== Chunk size comparison (10,000 synthetic patterns, 10,000-token sentence) ==");
console.log("chunk size | chunks | compile ms | first run ms | warm run ms (median of 5) | raw hits");
if (maxCount >= 10_000) {
  const entries = syntheticEntries(10_000);
  const pre = preprocessText(syntheticSentence(10_000, 10_000).join(" "));
  for (const chunkSize of [16, 64, 256, 1024, 4096, 10_000]) {
    const engine = buildRegexEngine(entries, { chunkSize });
    const { cold, warm, result } = measure(() => executeSlangRegex(pre, engine), 5);
    console.log(`${pad(chunkSize, 10)} | ${pad(engine.report.chunkCount, 6)} | ${pad(engine.report.timings.compileMilliseconds.toFixed(1), 10)} | ${pad(cold.toFixed(1), 12)} | ${pad(warm.toFixed(1), 25)} | ${result.rawMatches.length}`);
  }
}

console.log("\n== Chunk size comparison (real-size dictionary: 1,500 synthetic patterns, 1,000-token sentence) ==");
console.log("chunk size | chunks | compile ms | first run ms | warm run ms (median of 7)");
{
  const entries = syntheticEntries(1_500);
  const pre = preprocessText(syntheticSentence(1_500, 1_000).join(" "));
  for (const chunkSize of [16, 64, 256, 1024, 1500]) {
    const engine = buildRegexEngine(entries, { chunkSize });
    const { cold, warm } = measure(() => executeSlangRegex(pre, engine), 7);
    console.log(`${pad(chunkSize, 10)} | ${pad(engine.report.chunkCount, 6)} | ${pad(engine.report.timings.compileMilliseconds.toFixed(1), 10)} | ${pad(cold.toFixed(2), 12)} | ${pad(warm.toFixed(2), 24)}`);
  }
}
