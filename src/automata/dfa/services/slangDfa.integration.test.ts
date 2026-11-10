import { describe, expect, it } from "vitest";
import { buildSlangDFA, getSlangDFA, rebuildSlangDFA, executeSlangDFA, recognizeSlang, validateSlangDFA } from "../index";
import { createDictionary } from "../../../services/slang/slangRepository";
import { DEFAULT_QUERY, queryDictionary } from "../../../services/slang/slangFilters";
import { preprocessText } from "../../../preprocessing";
import { normalizeDictionaryTerm } from "../../../preprocessing";
import { realFiles, realVerification } from "../../../test/fixtures";

// Everything here runs against the REAL Phase 02 dictionary and the REAL Phase 03 preprocessing engine.
const dictionary = createDictionary(realFiles, realVerification);
const dfa = getSlangDFA(dictionary);
const run = (text: string) => recognizeSlang(text, dfa).execution;
const found = (text: string) => run(text).matches.map((m) => `${m.matchedText}=${m.entryIds.join("+")}`);

describe("automaton built from the real dictionary", () => {
  it("is generated from the dictionary and has consistent statistics", () => {
    const s = dfa.stats;
    expect(dictionary.entries.length).toBeGreaterThanOrEqual(1000);
    expect(s.stateCount).toBe(s.transitionCount + 1); // a trie has one edge per non-root state
    expect(s.failureLinkCount).toBe(s.stateCount - 1);
    expect(s.patternCount).toBe(Object.values(dfa.report.patternsByKind).reduce((a, b) => a + b, 0));
    expect(s.patternCount).toBeGreaterThanOrEqual(dictionary.entries.length - dfa.report.skippedPatterns.filter((p) => p.kind === "term").length);
    expect(s.distinctPatternCount).toBeLessThanOrEqual(s.patternCount);
    expect(s.acceptingStateCount).toBeGreaterThanOrEqual(s.distinctPatternCount);
    expect(s.alphabetSize).toBe(dfa.alphabetTokens.length);
    expect(dfa.report.entryCount).toBe(dictionary.entries.length);
  });

  it("reports patterns it cannot represent instead of dropping them silently", () => {
    for (const skipped of dfa.report.skippedPatterns) {
      expect(dictionary.byId.has(skipped.entryId)).toBe(true);
      expect(normalizeDictionaryTerm(skipped.text)).toEqual([]);
    }
  });

  it("keeps every dictionary entry when several entries share a token sequence", () => {
    for (const dup of dfa.report.duplicatePatterns) {
      expect(dup.entryIds.length).toBeGreaterThan(1);
      const matches = run(dup.tokens.join(" ")).matches;
      expect(matches.flatMap((m) => m.entryIds)).toEqual(expect.arrayContaining(dup.entryIds));
    }
  });

  it("passes every validation check, including the full transition table and the dictionary comparison", () => {
    const report = validateSlangDFA(dfa, { entries: dictionary.entries, denseLimit: 8_000_000 });
    expect(report.errors).toEqual([]);
    expect(report.valid).toBe(true);
    expect(report.checks.every((c) => !c.skipped)).toBe(true);
    expect(report.checks.find((c) => c.name.startsWith("transitions are deterministic"))!.detail).toMatch(/compared all/);
  });

  it("stores only dictionary references, not definitions", () => {
    for (const state of dfa.states) for (const ref of state.outputs) expect(Object.keys(ref).sort()).toEqual(["entryId", "kind", "text"]);
  });
});

describe("recognition on real input", () => {
  it.each(["rizz", "sus", "slay", "mid", "bet", "fire"])("recognises the single word %s", (word) => {
    const r = run(word);
    expect(r.status).toBe("MATCH_FOUND");
    expect(r.matches).toHaveLength(1);
    expect(r.matches[0]!.entryIds).toContain(dictionary.entries.find((e) => e.term === word)!.id);
  });

  it.each([
    ["no cap", "no-cap"],
    ["touch grass", "touch-grass"],
    ["main character energy", "main-character-energy"],
    ["let him cook", "let-him-cook"],
  ])("recognises the multi-word expression %s", (text, id) => {
    const r = run(text);
    expect(r.matches).toHaveLength(1);
    expect(r.matches[0]!.entryIds).toContain(id);
    expect(r.matches[0]!.endTokenIndex - r.matches[0]!.startTokenIndex + 1).toBe(text.split(" ").length);
  });

  it("recognises several expressions in one sentence (the example from the brief)", () => {
    expect(found("No cap, bro! That outfit is fire.")).toEqual(["No cap=no-cap", "bro=bro", "fire=fire"]);
  });

  it("reports repeated expressions separately, each with its own position", () => {
    const r = run("Bro, your rizz is strong. Bro, that was fire.");
    // tokens: bro(0) your(1) rizz(2) is(3) strong(4) bro(5) that(6) was(7) fire(8)
    expect(r.matches.map((m) => [m.matchedText, m.startTokenIndex, m.originalStart])).toEqual([["Bro", 0, 0], ["rizz", 2, 10], ["Bro", 5, 26], ["fire", 8, 40]]);
    expect(run("Bro, bro, bro!").matches.map((m) => m.originalStart)).toEqual([0, 5, 10]);
  });

  it("works with any capitalisation and punctuation, through Phase 03 normalisation", () => {
    for (const text of ["RIZZ", "rizz", "RiZz", "rizz!", "(rizz)", "  rizz  "]) expect(run(text).matches.map((m) => m.entryIds), text).toEqual([["rizz"]]);
    expect(run("sus?").matches.map((m) => m.entryIds)).toEqual([["sus"]]);
    expect(run("(slay)").matches.map((m) => m.entryIds)).toEqual([["slay"]]);
    expect(run("no cap,").matches.map((m) => m.entryIds)).toEqual([["no-cap"]]);
  });

  it("matches whole tokens only", () => {
    expect(run("better").status).toBe("NO_MATCH"); // contains "bet"
    expect(run("captain").status).toBe("NO_MATCH"); // contains "cap"
    expect(run("capital betrayal").status).toBe("NO_MATCH");
  });

  it("finds alternative spellings from the dictionary", () => {
    expect(run("he has riz").matches.map((m) => m.entryIds)).toEqual([["rizz"]]);
  });

  it("returns NO_MATCH for ordinary sentences", () => {
    expect(run("I am going to university.").status).toBe("NO_MATCH");
    expect(run("Today is a beautiful day.").status).toBe("NO_MATCH");
  });

  it("reports a dictionary entry even when it is also an ordinary word (context is for a later phase)", () => {
    // The dictionary contains the entry "this" (classic internet slang), so the automaton honestly reports it.
    expect(dictionary.entries.some((e) => e.term === "this")).toBe(true);
    expect(found("This sentence contains no dictionary slang.")).toEqual(["This=this"]);
  });

  it("handles empty, unknown, Unicode and emoji input safely", () => {
    expect(run("").status).toBe("EMPTY_INPUT");
    expect(run("   \n ").status).toBe("EMPTY_INPUT");
    expect(run("zzzzqx qqqqqy").status).toBe("NO_MATCH");
    expect(run("Café 你好 мир 🔥").status).toBe("NO_MATCH");
    expect(run("no cap 🔥🔥 bro 😭").matches.map((m) => m.matchedText)).toEqual(["no cap", "bro"]);
  });

  it("scales to long input", () => {
    const text = Array.from({ length: 2000 }, () => "No cap, bro! That outfit is fire.").join(" ");
    const r = run(text);
    expect(r.totalMatches).toBe(6000);
    expect(r.status).toBe("MATCH_FOUND");
  });
});

describe("recognition is correct for every dictionary entry", () => {
  const recognisable = dictionary.entries.filter((e) => normalizeDictionaryTerm(e.term).length > 0);

  it("recognises every entry's term and returns its id, with matching positions", () => {
    for (const entry of recognisable) {
      const r = run(entry.term);
      const tokens = normalizeDictionaryTerm(entry.term);
      const whole = r.matches.find((m) => m.normalizedPattern.join(" ") === tokens.join(" "));
      expect(whole, entry.term).toBeDefined();
      expect(whole!.entryIds, entry.term).toContain(entry.id);
      expect(entry.term.slice(whole!.originalStart, whole!.originalEnd), entry.term).toBe(whole!.matchedText);
    }
  });

  it("recognises every alternative spelling and returns the same entry", () => {
    for (const entry of dictionary.entries) {
      for (const alt of entry.alternativeSpellings) {
        if (normalizeDictionaryTerm(alt).length === 0) continue;
        expect(run(alt).matches.flatMap((m) => m.entryIds), `${entry.term} / ${alt}`).toContain(entry.id);
      }
    }
  });

  it("only ever returns ids that exist in the dictionary, and patterns that normalise to the matched tokens", () => {
    for (const text of ["No cap, bro! That outfit is fire.", "touch grass bestie", "rizz god main character energy ate"]) {
      for (const m of run(text).matches) {
        for (const id of m.entryIds) expect(dictionary.byId.has(id)).toBe(true);
        for (const source of m.sources) expect(normalizeDictionaryTerm(source.text)).toEqual(m.normalizedPattern);
      }
    }
  });
});

describe("service behaviour", () => {
  it("builds once per dictionary and reuses the automaton", () => {
    expect(getSlangDFA(dictionary)).toBe(dfa);
    expect(getSlangDFA(dictionary)).toBe(getSlangDFA(dictionary));
  });

  it("rebuilds on request, and builds a new automaton for a changed dictionary", () => {
    const fresh = rebuildSlangDFA(dictionary);
    expect(fresh).not.toBe(dfa);
    expect(getSlangDFA(dictionary)).toBe(fresh);
    expect(fresh.stats.stateCount).toBe(dfa.stats.stateCount);
    const changed = createDictionary(realFiles.map((f) => (f.file === "gen-z.json" ? { ...f, entries: f.entries.slice(1) } : f)), realVerification);
    expect(getSlangDFA(changed)).not.toBe(fresh);
    expect(getSlangDFA(changed).stats.patternCount).toBeLessThan(fresh.stats.patternCount);
  });

  it("accepts a Phase 03 result directly and gives the same answer as recognizeSlang", () => {
    const pre = preprocessText("No cap, bro!");
    expect(executeSlangDFA(pre, dfa)).toEqual(recognizeSlang("No cap, bro!", dfa).execution);
  });

  it("builds a standalone automaton from plain entries", () => {
    const small = buildSlangDFA(dictionary.entries.slice(0, 50));
    expect(small.stats.stateCount).toBeLessThan(dfa.stats.stateCount);
  });

  it("leaves dictionary search unchanged", () => {
    expect(queryDictionary(dictionary, { ...DEFAULT_QUERY, text: "rizz" }).items[0]!.term).toBe("rizz");
  });
});
