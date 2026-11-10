import { describe, expect, it } from "vitest";
import { createTrie, insertPattern, pathTokens } from "./trieBuilder";
import { buildFailureLinks } from "./failureLinkBuilder";
import { buildAutomaton, buildAutomatonFromPatterns } from "./dfaBuilder";
import { extractPatterns } from "../utils/patternExtractor";
import { describeState, findStateByPath, describeFormalDefinition } from "../utils/stateInspector";
import { entry, pattern } from "../../../test/dfaFixtures";

const ref = (entryId: string) => ({ entryId, kind: "term" as const, text: entryId });

describe("trie construction and state generation", () => {
  it("generates one state per distinct prefix, with readable ids, depths and accepting ends", () => {
    const trie = createTrie();
    insertPattern(trie, ["no", "cap"], ref("no-cap"));
    expect(trie.states.map((s) => [s.id, s.depth])).toEqual([["q0", 0], ["q1", 1], ["q2", 2]]);
    expect(trie.states[2]!.outputs.map((o) => o.entryId)).toEqual(["no-cap"]);
    expect(trie.states[1]!.outputs).toEqual([]);
    expect(trie.transitionCount).toBe(2);
  });

  it("shares prefixes: 'no cap', 'no way' and 'noob' make 5 states (the example in the brief)", () => {
    const trie = createTrie();
    insertPattern(trie, ["no", "cap"], ref("no-cap"));
    insertPattern(trie, ["no", "way"], ref("no-way"));
    insertPattern(trie, ["noob"], ref("noob"));
    expect(trie.states).toHaveLength(5);
    expect(trie.states[0]!.transitions?.size).toBe(2); // "no" and "noob" leave q0
    expect(trie.states[1]!.transitions?.size).toBe(2); // "cap" and "way" leave q1
    expect(trie.transitionCount).toBe(4);
    expect(pathTokens(trie.states, trie.alphabetTokens, 3)).toEqual(["no", "way"]);
    expect(pathTokens(trie.states, trie.alphabetTokens, 0)).toEqual([]);
  });

  it("keeps every entry that claims the same sequence, and ignores the same entry repeating it", () => {
    const trie = createTrie();
    insertPattern(trie, ["fyp"], ref("fyp"));
    insertPattern(trie, ["fyp"], ref("for-you-page"));
    insertPattern(trie, ["fyp"], ref("for-you-page"));
    expect(trie.states).toHaveLength(2);
    expect(trie.states[1]!.outputs.map((o) => o.entryId)).toEqual(["fyp", "for-you-page"]);
  });

  it("interns each token once into the alphabet", () => {
    const trie = createTrie();
    insertPattern(trie, ["a", "b", "a"], ref("x"));
    expect(trie.alphabetTokens).toEqual(["a", "b"]);
    expect([...trie.alphabet]).toEqual([["a", 0], ["b", 1]]);
  });

  it("gives identical state ids for identical input (deterministic construction)", () => {
    const patterns = [pattern("1", "no cap"), pattern("2", "no way"), pattern("3", "touch grass")];
    const a = buildAutomatonFromPatterns(patterns);
    const b = buildAutomatonFromPatterns(patterns);
    expect(a.states.map((s) => [s.id, s.parent, s.viaToken, s.failure])).toEqual(b.states.map((s) => [s.id, s.parent, s.viaToken, s.failure]));
  });
});

describe("failure links (classic example: 'a b c', 'b c d', 'c')", () => {
  const trie = createTrie();
  insertPattern(trie, ["a", "b", "c"], ref("P1"));
  insertPattern(trie, ["b", "c", "d"], ref("P2"));
  insertPattern(trie, ["c"], ref("P3"));
  const linked = buildFailureLinks(trie.states);
  const id = (i: number) => trie.states[i]!.id;
  const failure = (i: number) => id(trie.states[i]!.failure);

  it("creates q1..q7 in insertion order", () => {
    expect(trie.states.map((s) => pathTokens(trie.states, trie.alphabetTokens, s.index).join(" "))).toEqual(["", "a", "a b", "a b c", "b", "b c", "b c d", "c"]);
    expect(linked).toBe(7);
  });

  it("links each state to the longest proper suffix that is a pattern prefix", () => {
    expect(failure(1)).toBe("q0"); // "a"      → no suffix
    expect(failure(2)).toBe("q4"); // "a b"    → "b"
    expect(failure(3)).toBe("q5"); // "a b c"  → "b c"
    expect(failure(4)).toBe("q0"); // "b"
    expect(failure(5)).toBe("q7"); // "b c"    → "c"
    expect(failure(6)).toBe("q0"); // "b c d"  → no suffix is a prefix
    expect(failure(7)).toBe("q0"); // "c"
  });

  it("every failure link goes to a strictly shallower state", () => {
    for (const s of trie.states.slice(1)) expect(trie.states[s.failure]!.depth).toBeLessThan(s.depth);
  });

  it("links to shorter patterns that are suffixes (dictionary links) and marks accepting states", () => {
    expect(trie.states[3]!.dictionaryLink).toBe(7); // "a b c" ends with pattern "c"
    expect(trie.states[5]!.dictionaryLink).toBe(7); // "b c" is not a pattern, but ends with "c"
    expect(trie.states[2]!.dictionaryLink).toBe(-1);
    expect(trie.states.map((s) => s.accepting)).toEqual([false, false, false, true, false, true, true, true]);
    expect(trie.states[5]!.outputs).toEqual([]); // accepting only through its suffix
  });
});

describe("pattern extraction (dictionary integration)", () => {
  const entries = [entry("rizz", "Rizz", ["riz"]), entry("no-cap", "No Cap", ["nocap", "no-cap"]), entry("op", "overpowered", [], ["OP"]), entry("thread", "thread", ["🧵"])];

  it("uses term, alternative spellings and abbreviations, normalised with the Phase 03 rules", () => {
    const { patterns, skipped } = extractPatterns(entries);
    expect(patterns.map((p) => [p.entryId, p.kind, p.tokens])).toEqual([
      ["rizz", "term", ["rizz"]],
      ["rizz", "alternative-spelling", ["riz"]],
      ["no-cap", "term", ["no", "cap"]],
      ["no-cap", "alternative-spelling", ["nocap"]],
      // "no-cap" normalises to the same tokens as the term, so it is registered once
      ["op", "term", ["overpowered"]],
      ["op", "abbreviation", ["op"]],
      ["thread", "term", ["thread"]],
    ]);
    expect(skipped).toEqual([{ entryId: "thread", text: "🧵", kind: "alternative-spelling", reason: "contains no word tokens after normalisation" }]);
  });

  it("can leave out alternative spellings and abbreviations", () => {
    const { patterns } = extractPatterns(entries, { includeAlternativeSpellings: false, includeAbbreviations: false });
    expect(patterns.map((p) => p.entryId)).toEqual(["rizz", "no-cap", "op", "thread"]);
  });

  it("does not turn synonyms or expansions into patterns", () => {
    const withExtras = { ...entry("fr", "fr"), synonyms: ["for real"], standsFor: "for real" };
    expect(extractPatterns([withExtras]).patterns.map((p) => p.tokens)).toEqual([["fr"]]);
  });
});

describe("buildAutomaton: statistics and report", () => {
  const dfa = buildAutomaton([entry("e1", "no cap"), entry("e2", "no way"), entry("e3", "noob"), entry("e4", "cap"), entry("e5", "fyp"), entry("e6", "FYP", [], [])]);

  it("reports real counts", () => {
    expect(dfa.stats.patternCount).toBe(6);
    // q0, no, cap(after no), way, noob, cap, fyp
    expect(dfa.stats.stateCount).toBe(7);
    expect(dfa.stats.transitionCount).toBe(6);
    expect(dfa.stats.failureLinkCount).toBe(6);
    expect(dfa.stats.distinctPatternCount).toBe(5); // "fyp" is claimed by two entries
    expect(dfa.stats.alphabetSize).toBe(5); // distinct tokens: no, cap, way, noob, fyp
    expect(dfa.stats.maxDepth).toBe(2);
  });

  it("reports duplicate patterns while keeping all entry ids", () => {
    expect(dfa.report.duplicatePatterns).toEqual([{ tokens: ["fyp"], stateId: dfa.states.find((s) => s.outputs.length > 1)!.id, entryIds: ["e5", "e6"] }]);
  });

  it("counts accepting states, including ones accepting through a shorter suffix pattern", () => {
    // pattern ends: "no cap", "no way", "noob", "cap", "fyp" (5) + "no cap" also ends with pattern "cap" (already counted)
    expect(dfa.stats.acceptingStateCount).toBe(5);
  });

  it("describes states and the formal definition from real data", () => {
    const noCap = findStateByPath(dfa, ["no", "cap"])!;
    expect(describeState(dfa, noCap)).toMatchObject({ path: ["no", "cap"], accepting: true, depth: 2 });
    expect(describeState(dfa, findStateByPath(dfa, ["no"])!).transitions).toEqual([{ token: "cap", to: "q2" }, { token: "way", to: "q3" }]);
    expect(findStateByPath(dfa, ["no", "zzz"])).toBeNull();
    const formal = describeFormalDefinition(dfa);
    expect(formal).toMatchObject({ stateCount: 7, alphabetSize: 6, dictionaryAlphabetSize: 5, initialState: "q0", explicitTransitions: 6 });
    expect(formal.totalTransitions).toBe(7 * 6);
  });
});
