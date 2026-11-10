/**
 * Prints facts about the REAL automaton built from the real dictionary: statistics, the formal definition,
 * build report, validation, a transition table, and real execution traces.
 *   npm run report:dfa
 * Everything printed is computed from the dictionary files; nothing is typed in by hand.
 */
import { createDictionary } from "../src/services/slang/slangDictionary.ts";
import { readEntryFiles } from "./dictionaryFiles.ts";
import { buildSlangDFA, describeFormalDefinition, describeState, findStateByPath, recognizeSlang, validateSlangDFA } from "../src/automata/dfa/index.ts";

const dictionary = createDictionary(readEntryFiles());
const dfa = buildSlangDFA(dictionary.entries);
const formal = describeFormalDefinition(dfa);
const n = (value: number) => value.toLocaleString("en-US");

console.log("\n== Automaton built from the real dictionary ==");
console.log(`dictionary entries ........ ${n(dfa.report.entryCount)}`);
console.log(`patterns inserted ......... ${n(dfa.stats.patternCount)}  (terms ${dfa.report.patternsByKind.term}, alternative spellings ${dfa.report.patternsByKind["alternative-spelling"]}, abbreviations ${dfa.report.patternsByKind.abbreviation})`);
console.log(`distinct token sequences .. ${n(dfa.stats.distinctPatternCount)}`);
console.log(`states |Q| ................ ${n(formal.stateCount)}`);
console.log(`explicit transitions ...... ${n(formal.explicitTransitions)}  (trie edges; = |Q| - 1)`);
console.log(`failure links ............. ${n(dfa.stats.failureLinkCount)}`);
console.log(`accepting states |F| ...... ${n(formal.acceptingStateCount)}  (${n(dfa.stats.distinctPatternCount)} end a pattern; the rest end with a shorter pattern as suffix)`);
console.log(`alphabet |Σ| .............. ${n(formal.alphabetSize)}  (${n(formal.dictionaryAlphabetSize)} dictionary tokens + ⊥)`);
console.log(`complete δ domain |Q|x|Σ| . ${n(formal.totalTransitions)}`);
console.log(`maximum pattern length .... ${dfa.stats.maxDepth} tokens`);
console.log(`build time ................ ${dfa.stats.buildMilliseconds.toFixed(1)} ms (this run)`);
console.log(`initial state ............. ${formal.initialState}`);

console.log("\n== Skipped patterns (no word tokens after normalisation) ==");
for (const s of dfa.report.skippedPatterns) console.log(`  ${s.text}  (${s.kind} of "${dictionary.byId.get(s.entryId)?.term}")`);

console.log("\n== Duplicate patterns (one token sequence, several entries) ==");
for (const d of dfa.report.duplicatePatterns) console.log(`  [${d.tokens.join(" ")}] at ${d.stateId} -> ${d.entryIds.join(", ")}`);

const validation = validateSlangDFA(dfa, { entries: dictionary.entries, denseLimit: 8_000_000 });
console.log(`\n== Validation: ${validation.valid ? "VALID" : "INVALID"} ==`);
for (const c of validation.checks) console.log(`  ${c.skipped ? "SKIP" : c.passed ? "PASS" : "FAIL"}  ${c.name}${c.detail ? "  (" + c.detail + ")" : ""}`);
for (const e of validation.errors) console.log(`  ERROR ${e.check}: ${e.message}`);

// Transition table: the real states around the pattern "no cap".
function row(index: number) {
  const s = describeState(dfa, index);
  // q0 has one edge per distinct first token (over a thousand); show only the edge this table is about.
  const shown = index === 0 ? s.transitions.filter((t) => t.token === "no") : s.transitions;
  const edges = (shown.map((t) => `${t.token} -> ${t.to}`).join(", ") || "(none)") + (index === 0 ? `, ... (${s.transitions.length.toLocaleString("en-US")} edges in all)` : "");
  const accepts = s.patterns.map((p) => `${dictionary.byId.get(p.entryId)?.term} [${p.entryId}]`).join(", ") || "-";
  return `| ${s.id} | ${s.depth} | ${s.path.join(" ") || "(empty)"} | ${edges} | ${s.failureId} | ${s.accepting ? "yes" : "no"} | ${accepts} |`;
}
const q0 = 0;
const no = findStateByPath(dfa, ["no"]);
const noCap = findStateByPath(dfa, ["no", "cap"]);
console.log("\n== Transition table (states on the path of \"no cap\", and their explicit edges) ==");
console.log("| state | depth | path | explicit edges (token -> state) | failure | accepting | patterns ending here |");
console.log("|---|---|---|---|---|---|---|");
for (const index of [q0, no, noCap]) if (index !== null) console.log(row(index));
console.log("(every token without an edge in a row is resolved through the failure link; unknown tokens go to q0)");

function printTrace(text: string) {
  const { execution } = recognizeSlang(text, dfa);
  console.log(`\n== Trace: ${JSON.stringify(text)} -> ${execution.status}, final state ${execution.finalStateId} ==`);
  console.log("| step | token | from | to | transition | failure path | accepting | entries |");
  console.log("|---|---|---|---|---|---|---|---|");
  for (const t of execution.trace) {
    console.log(`| ${t.step} | ${t.token}${t.inAlphabet ? "" : " (⊥)"} | ${t.currentStateId} | ${t.nextStateId} | ${t.transitionType} | ${t.failurePath.join(" -> ") || "-"} | ${t.isAccepting ? "yes" : "no"} | ${t.acceptedEntryIds.join(", ") || "-"} |`);
  }
  console.log(`matches: ${execution.matches.map((m) => `"${m.matchedText}" tokens ${m.startTokenIndex}-${m.endTokenIndex} chars [${m.originalStart},${m.originalEnd}) -> ${m.entryIds.join("+")}`).join("; ") || "none"}`);
}
printTrace("No cap, bro! That outfit is fire.");
printTrace("I am going to university.");
printTrace("This sentence contains no dictionary slang.");

// A real failure transition: a state s whose failure state f has an edge that s lacks.
let found = false;
for (const state of dfa.states) {
  if (found || state.failure === 0 || state.depth < 2) continue;
  const failure = dfa.states[state.failure]!;
  for (const tokenId of failure.transitions?.keys() ?? []) {
    if (state.transitions?.has(tokenId)) continue;
    const sentence = [...describeState(dfa, state.index).path, dfa.alphabetTokens[tokenId]!].join(" ");
    console.log(`\n(real failure example: ${state.id} "${describeState(dfa, state.index).path.join(" ")}" fails to ${failure.id} "${describeState(dfa, failure.index).path.join(" ")}")`);
    printTrace(sentence);
    found = true;
    break;
  }
}
if (!found) console.log("\n(no state in the real dictionary has a non-root failure link with a usable continuation)");
