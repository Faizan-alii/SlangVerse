/**
 * Translation benchmark on the REAL dictionary, run in plain Node.
 *   npm run bench:translation
 * Inputs are built from the dictionary's own example sentences, cut to about 100, 1,000 and 10,000 characters.
 * Reports real measurements from this machine: one-time engine build, then first and warm translation times
 * split into preprocessing, recognition (both engines) and everything else.
 */
import { createDictionary } from "../src/services/slang/slangDictionary.ts";
import { readEntryFiles } from "./dictionaryFiles.ts";
import { createTranslator } from "../src/translation/index.ts";
import { getSlangDFA } from "../src/automata/dfa/index.ts";
import { getRegexEngine } from "../src/regex/index.ts";

const dictionary = createDictionary(readEntryFiles());

const t0 = performance.now();
getSlangDFA(dictionary);
const dfaBuild = performance.now() - t0;
const t1 = performance.now();
getRegexEngine(dictionary);
const regexBuild = performance.now() - t1;
const translator = createTranslator(dictionary);
console.log(`Node ${process.version} · ${process.platform} ${process.arch} · dictionary ${dictionary.entries.length} entries`);
console.log(`one-time build: DFA ${dfaBuild.toFixed(1)} ms, Regex ${regexBuild.toFixed(1)} ms (cached afterwards, never rebuilt per sentence)\n`);

const examples = dictionary.entries.flatMap((e) => e.examples);
function textOfLength(target: number): string {
  let out = "";
  for (let i = 0; out.length < target; i++) out += (out ? " " : "") + examples[(i * 7) % examples.length];
  return out.slice(0, target);
}
const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]!;

console.log("chars | tokens | matches (selected/reconciled) | first run ms | warm total ms | preprocess ms | recognition ms | other ms | status");
for (const target of [100, 1_000, 10_000]) {
  const text = textOfLength(target);
  const first = translator.translate(text);
  const runs = Array.from({ length: target >= 10_000 ? 7 : 15 }, () => translator.translate(text));
  const total = median(runs.map((r) => r.timings.totalMilliseconds));
  const pre = median(runs.map((r) => r.timings.preprocessMilliseconds));
  const rec = median(runs.map((r) => r.timings.recognitionMilliseconds));
  const r = runs[0]!;
  console.log(
    `${String(text.length).padStart(5)} | ${String(r.processingSummary.totalTokens).padStart(6)} | ${String(r.processingSummary.totalMatches).padStart(8)}/${String(r.processingSummary.reconciledMatches).padEnd(9)} | ${first.timings.totalMilliseconds.toFixed(2).padStart(12)} | ${total.toFixed(2).padStart(13)} | ${pre.toFixed(2).padStart(13)} | ${rec.toFixed(2).padStart(14)} | ${(total - pre - rec).toFixed(2).padStart(8)} | ${r.status}`,
  );
}
