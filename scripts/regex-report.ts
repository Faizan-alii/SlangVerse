/**
 * Prints facts about the REAL regex registry built from the real dictionary: counts, duplicates, skipped patterns,
 * validation, example generated patterns, and real executions.
 *   npm run report:regex
 * Everything printed is computed from the dictionary files; nothing is typed in by hand.
 */
import { createDictionary } from "../src/services/slang/slangDictionary.ts";
import { readEntryFiles } from "./dictionaryFiles.ts";
import { buildRegexEngine, recognizeSlangRegex, summarizeRegistry, validateRegexRegistry, validateRegexResult } from "../src/regex/index.ts";

const dictionary = createDictionary(readEntryFiles());
const engine = buildRegexEngine(dictionary.entries);
const summary = summarizeRegistry(engine);
const n = (value: number) => value.toLocaleString("en-US");

console.log("\n== Registry built from the real dictionary ==");
console.log(`dictionary entries ........ ${n(engine.report.entryCount)}`);
console.log(`patterns extracted ........ ${n(Object.values(engine.report.patternsByKind).reduce((a, b) => a + b, 0))}  (terms ${engine.report.patternsByKind.term}, alternative spellings ${engine.report.patternsByKind["alternative-spelling"]}, abbreviations ${engine.report.patternsByKind.abbreviation})`);
console.log(`distinct patterns ......... ${n(summary.totalPatterns)}  (valid ${n(summary.validPatterns)}, invalid ${n(summary.invalidPatterns)})`);
console.log(`patterns by token count ... ${Object.entries(summary.patternsByTokenCount).map(([k, v]) => `${k}:${v}`).join("  ")}`);
console.log(`compiled chunks ........... ${summary.chunkCount} (${summary.chunkSize} patterns per chunk, ${engine.report.splitChunks} split)`);
console.log(`generated source .......... ${n(summary.totalSourceCharacters)} characters across all single patterns`);
console.log(`build version ............. ${summary.buildVersion}`);
const t = engine.report.timings;
console.log(`build time ................ ${t.totalMilliseconds.toFixed(1)} ms (extract ${t.extractMilliseconds.toFixed(1)}, generate ${t.generateMilliseconds.toFixed(1)}, compile ${t.compileMilliseconds.toFixed(1)}) on this run`);

console.log("\n== Skipped patterns (no word tokens after normalisation) ==");
for (const s of engine.report.skippedPatterns) console.log(`  ${s.text}  (${s.kind} of "${dictionary.byId.get(s.entryId)?.term}")`);

console.log("\n== Duplicate patterns (one expression, several entries) ==");
for (const d of engine.report.duplicatePatterns) console.log(`  [${d.normalizedExpression}] ${d.patternId} -> ${d.entryIds.join(", ")}`);

console.log("\n== Compile failures ==");
console.log(engine.report.compileFailures.length === 0 ? "  none" : engine.report.compileFailures.map((f) => `  ${f.patternId} ${f.normalizedExpression}: ${f.error}`).join("\n"));

const validation = validateRegexRegistry(engine, { entries: dictionary.entries });
console.log(`\n== Validation: ${validation.valid ? "VALID" : "INVALID"} ==`);
for (const c of validation.checks) console.log(`  ${c.passed ? "PASS" : "FAIL"}  ${c.name}  (${c.detail})`);
for (const i of validation.issues) console.log(`  ISSUE ${i.check}: ${i.message}`);

console.log("\n== Real generated patterns ==");
for (const expression of ["rizz", "no cap", "main character energy", "ate", "fr", "riz"]) {
  const p = engine.registry.patterns.find((x) => x.normalizedExpression === expression);
  if (p) console.log(`  ${p.patternId}  "${expression}"  entries [${p.dictionaryEntryIds.join(", ")}]\n    ${p.regexSource}`);
}
const firstChunk = engine.runtime.chunks[0];
if (firstChunk) console.log(`\n== Chunk 0 source (${firstChunk.patternIds.length} patterns, first 300 characters) ==\n  ${firstChunk.source.slice(0, 300)}…`);

console.log("\n== Real executions ==");
for (const text of ["Bro, your rizz is strong, no cap!", "Main character energy, no cap.", "This is better than the alphabet, bet.", "bro bro bro"]) {
  const { preprocessing, execution } = recognizeSlangRegex(text, engine);
  const check = validateRegexResult(execution, preprocessing);
  console.log(`\n  "${text}"  -> ${execution.status}, ${execution.totalMatches} match(es), ${execution.rawMatches.length} raw, result check ${check.valid ? "ok" : "FAILED"}`);
  for (const m of execution.matches) console.log(`    [${m.originalStart},${m.originalEnd}) "${m.matchedText}" = "${m.normalizedPattern}" -> ${m.dictionaryEntryIds.join(", ")} (tokens ${m.startTokenIndex}-${m.endTokenIndex})`);
}
