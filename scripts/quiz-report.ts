/**
 * Builds the question bank from the REAL dictionary, validates every question and prints the dataset report.
 *   npm run report:quiz
 * Exit code 1 when any question is invalid or duplicated. Nothing printed is typed in by hand.
 */
import { createDictionary } from "../src/services/slang/slangDictionary.ts";
import { readEntryFiles } from "./dictionaryFiles.ts";
import { buildQuestionBank } from "../src/quiz/core/questionBank.ts";
import { validateBank } from "../src/quiz/core/bankValidator.ts";
import { generateSession } from "../src/quiz/core/sessionGenerator.ts";
import { seededRandom } from "../src/quiz/core/random.ts";
import { DIFFICULTIES, QUESTION_COUNTS } from "../src/quiz/types.ts";

const dictionary = createDictionary(readEntryFiles());
const started = performance.now();
const bank = buildQuestionBank(dictionary.entries);
const buildMs = performance.now() - started;
const report = validateBank(bank, new Set(dictionary.entries.map((e) => e.id)));
const n = (v: number) => v.toLocaleString("en-US");

console.log("\n== Question bank built from the real dictionary ==");
console.log(`dictionary entries ......... ${n(dictionary.entries.length)}`);
console.log(`entries without questions .. ${n(report.skippedEntries)} (offensive or vulgar, emoji or suffix, or no safe distractors)`);
console.log(`questions .................. ${n(report.total)}`);
console.log(`  easy ..................... ${n(report.byDifficulty.easy)}`);
console.log(`  medium ................... ${n(report.byDifficulty.medium)}`);
console.log(`  hard ..................... ${n(report.byDifficulty.hard)}`);
console.log(`unique slang terms covered . ${n(report.uniqueSlangTerms)}`);
console.log(`categories covered ......... ${report.categories.length}`);
console.log(`build time ................. ${buildMs.toFixed(0)} ms (this run)`);
console.log(`bank version ............... ${bank.version}`);

console.log("\n== By question type ==");
for (const [type, count] of Object.entries(report.byType)) console.log(`  ${type.padEnd(13)} ${String(count).padStart(5)}   (easy ${report.byDifficultyAndType.easy[type as keyof typeof report.byType] ?? 0}, medium ${report.byDifficultyAndType.medium[type as keyof typeof report.byType] ?? 0}, hard ${report.byDifficultyAndType.hard[type as keyof typeof report.byType] ?? 0})`);

console.log("\n== By category ==");
for (const [category, count] of Object.entries(report.categoryCounts).sort((a, b) => b[1] - a[1])) console.log(`  ${category.padEnd(18)} ${String(count).padStart(5)}`);

console.log("\n== Quality ==");
console.log(`invalid records ............ ${report.invalid.length}`);
console.log(`duplicate records .......... ${report.duplicates.length}`);
console.log(`correct option position .... ${Object.entries(report.correctPosition).map(([k, v]) => `${k} ${((v / report.total) * 100).toFixed(1)}%`).join("  ")}`);
console.log(`correct is the longest ..... ${(report.correctIsLongestShare * 100).toFixed(1)}% (chance level is 25%)`);
for (const i of report.invalid.slice(0, 20)) console.log(`  INVALID ${i.id}: ${i.problems.join("; ")}`);
for (const d of report.duplicates.slice(0, 20)) console.log(`  DUPLICATE ${d.kind}: ${d.ids.join(", ")} (${d.detail})`);

console.log("\n== Session generation (seeded, 500 sessions per size and difficulty) ==");
let sessions = 0;
let repeats = 0;
for (const difficulty of DIFFICULTIES) {
  for (const count of QUESTION_COUNTS) {
    for (let seed = 1; seed <= 500; seed++) {
      const r = generateSession(bank, { difficulty, count }, { random: seededRandom(seed) });
      if (!r.ok || r.session.questionIds.length !== count) throw new Error(`session ${difficulty} ${count} seed ${seed} failed`);
      if (new Set(r.session.questionIds).size !== count) repeats++;
      sessions++;
    }
  }
}
console.log(`sessions generated ......... ${n(sessions)}, with a repeated question: ${repeats}`);

console.log("\n== Samples ==");
for (const id of ["meaning-rizz", "recognition-sus", "abbreviation-iykyk", "context-op-1"]) {
  const q = bank.byId.get(id);
  if (!q) continue;
  console.log(`[${q.difficulty}/${q.questionType}] ${q.question}\n    ${q.options.map((o) => `${o.id}${o.id === q.correctOptionId ? "*" : ""}) ${o.text}`).join(" | ")}`);
}
if (!report.valid) process.exit(1);
