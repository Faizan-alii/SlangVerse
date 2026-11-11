/**
 * Runs the real Translation Engine on the real dictionary and prints what it actually produces.
 *   npm run report:translation
 * Every line is computed; nothing is typed in by hand except the input sentences.
 */
import { createDictionary } from "../src/services/slang/slangDictionary.ts";
import { readEntryFiles } from "./dictionaryFiles.ts";
import { createTranslator } from "../src/translation/index.ts";

const dictionary = createDictionary(readEntryFiles());
const translator = createTranslator(dictionary);

const SENTENCES = [
  "No cap, bro! That outfit is fire.",
  "I am studying computer science today.",
  "Bro, bro, that was fire!",
  "No cap, he let him cook.",
  "Main Character Energy",
  "This expression is not in our dictionary.",
  "BRO!!! No Cap??? That's fire!!!",
  "I think this movie is mid, but the ending was fire.",
  "She has too much rizz.",
  "Stop being delulu.",
  "RIZZ",
];
if (process.argv.length > 2) SENTENCES.splice(0, SENTENCES.length, ...process.argv.slice(2));

const agreement = { both: 0, dfaOnly: 0, regexOnly: 0 };
for (const text of SENTENCES) {
  const r = translator.translate(text);
  agreement.both += r.agreement.both;
  agreement.dfaOnly += r.agreement.dfaOnly;
  agreement.regexOnly += r.agreement.regexOnly;
  console.log(`\n"${text}"\n  -> ${r.status}: "${r.translatedText}"`);
  console.log(`  engines: DFA ${r.dfaStatus} (${r.engines.dfa.matches}), Regex ${r.regexStatus} (${r.engines.regex.matches}) · agreement both=${r.agreement.both} dfaOnly=${r.agreement.dfaOnly} regexOnly=${r.agreement.regexOnly} · suppressed ${r.suppressedMatches.length}`);
  for (const m of r.matches) {
    console.log(`  [${m.originalStart},${m.originalEnd}) "${m.matchedText}" ${m.recognitionSource} entry=${m.primaryEntryId}${m.isAmbiguous ? " AMBIGUOUS(" + m.meanings.length + ")" : ""} -> ${m.replacementText === null ? "(unchanged: " + m.unchangedReason + ")" : `"${m.replacementText}"`}  | meaning: ${m.selectedMeaning.meaning}`);
  }
  for (const s of r.suppressedMatches) console.log(`  suppressed "${s.match.matchedText}" (${s.match.normalizedPattern}) ${s.reason}`);
  if (r.warnings.length) console.log(`  warnings: ${r.warnings.join(" | ")}`);
}
console.log(`\nTotal agreement over ${SENTENCES.length} sentences: both=${agreement.both} dfaOnly=${agreement.dfaOnly} regexOnly=${agreement.regexOnly}`);
