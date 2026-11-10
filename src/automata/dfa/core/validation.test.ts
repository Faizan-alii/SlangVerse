import { describe, expect, it } from "vitest";
import { buildAutomaton } from "./dfaBuilder";
import { validateAutomaton } from "./dfaValidator";
import { findHits } from "./dfaExecutor";
import { entry, seededRandom } from "../../../test/dfaFixtures";
import type { DfaDictionaryEntry, SlangAutomaton } from "../types";

const entries: DfaDictionaryEntry[] = [
  entry("no-cap", "no cap", ["nocap"]),
  entry("no-way", "no way"),
  entry("cap", "cap"),
  entry("a-b-c", "a b c"),
  entry("b-c-d", "b c d"),
  entry("c", "c"),
];
const build = () => buildAutomaton(entries);
/** An independent deep copy to corrupt (Map-aware). */
const copy = (a: SlangAutomaton): SlangAutomaton => structuredClone(a);
const failedChecks = (report: ReturnType<typeof validateAutomaton>) => report.checks.filter((c) => !c.passed).map((c) => c.name);

describe("validateAutomaton on a correct automaton", () => {
  it("passes every one of the ten checks, with real dictionary comparison", () => {
    const report = validateAutomaton(build(), { entries });
    expect(report.errors).toEqual([]);
    expect(report.valid).toBe(true);
    expect(report.checks).toHaveLength(10);
    expect(report.checks.every((c) => c.passed && !c.skipped)).toBe(true);
  });

  it("compares every (state, token) pair for small automata", () => {
    const report = validateAutomaton(build(), { entries });
    expect(report.checks.find((c) => c.name.startsWith("transitions are deterministic"))!.detail).toMatch(/compared all \d+ \(state, token\) pairs/);
  });

  it("skips (and says so) the checks that need the dictionary when none is given", () => {
    const report = validateAutomaton(build());
    expect(report.valid).toBe(true);
    expect(report.checks.filter((c) => c.skipped).map((c) => c.name)).toEqual(["registered patterns recognised exactly (no misses, no false accepts)", "identical inputs give identical results"]);
  });

  it("falls back to sampling when the full table would be too large, and still passes", () => {
    const report = validateAutomaton(build(), { entries, denseLimit: 10 });
    expect(report.valid).toBe(true);
    expect(report.checks.find((c) => c.name.startsWith("transitions are deterministic"))!.detail).toMatch(/too large for a full table/);
  });
});

describe("validateAutomaton detects corruption (each check fails when it should)", () => {
  it("a second initial state", () => {
    const dfa = copy(build());
    dfa.states[2]!.parent = -1;
    expect(failedChecks(validateAutomaton(dfa))).toContain("exactly one initial state");
  });

  it("duplicate or wrong state ids", () => {
    const dfa = copy(build());
    dfa.states[3]!.id = "q1";
    const report = validateAutomaton(dfa);
    expect(failedChecks(report)).toContain("unique state ids");
    expect(report.errors.some((e) => e.check === "unique state ids" && /Duplicate state id/.test(e.message))).toBe(true);
  });

  it("a transition to a state that does not exist", () => {
    const dfa = copy(build());
    const [tokenId] = [...dfa.states[0]!.transitions!.keys()];
    dfa.states[0]!.transitions!.set(tokenId!, 9999);
    const report = validateAutomaton(dfa);
    expect(failedChecks(report)).toContain("transitions reference valid states");
    expect(report.errors.some((e) => /missing state 9999/.test(e.message))).toBe(true);
  });

  it("a failure link to a missing state, to a deeper state, or to the wrong suffix state", () => {
    const missing = copy(build());
    missing.states[2]!.failure = 500;
    expect(failedChecks(validateAutomaton(missing))).toContain("failure links are valid and longest-suffix");

    const deeper = copy(build());
    deeper.states[1]!.failure = deeper.states.at(-1)!.index;
    expect(failedChecks(validateAutomaton(deeper))).toContain("failure links are valid and longest-suffix");

    // A shallower, valid-looking state that is not the longest suffix of the path.
    const wrong = copy(build());
    const target = wrong.states.find((s) => s.depth === 3)!;
    expect(target.failure).not.toBe(0);
    target.failure = 0;
    const report = validateAutomaton(wrong);
    expect(failedChecks(report)).toContain("failure links are valid and longest-suffix");
    expect(report.errors.some((e) => /longest proper suffix/.test(e.message))).toBe(true);
  });

  it("an unreachable (orphan) state", () => {
    const dfa = copy(build());
    dfa.states.push({ ...dfa.states[1]!, id: `q${dfa.states.length}`, index: dfa.states.length, transitions: null, outputs: [], accepting: false });
    const report = validateAutomaton(dfa);
    expect(failedChecks(report)).toEqual(expect.arrayContaining(["every state reachable from q0"]));
  });

  it("an accepting state that references an entry not in the dictionary", () => {
    const dfa = copy(build());
    const accepting = dfa.states.find((s) => s.outputs.length > 0)!;
    accepting.outputs = [{ entryId: "ghost-entry", kind: "term", text: accepting.outputs[0]!.text }];
    const report = validateAutomaton(dfa, { entries });
    expect(failedChecks(report)).toContain("accepting states reference real dictionary entries");
    expect(report.errors.some((e) => /"ghost-entry" is not in the dictionary/.test(e.message))).toBe(true);
  });

  it("a fabricated accepting state (pattern text does not match its path)", () => {
    const dfa = copy(build());
    const state = dfa.states.find((s) => s.depth === 2 && s.outputs.length > 0)!;
    state.outputs = [{ entryId: "no-cap", kind: "term", text: "something else" }];
    expect(failedChecks(validateAutomaton(dfa, { entries }))).toContain("accepting patterns equal their state's path");
  });

  it("an accepting flag that disagrees with the state's patterns", () => {
    const dfa = copy(build());
    dfa.states[1]!.accepting = !dfa.states[1]!.accepting;
    expect(failedChecks(validateAutomaton(dfa))).toContain("accepting states reference real dictionary entries");
  });

  it("a registered pattern that is no longer recognised (missing accepting state)", () => {
    const dfa = copy(build());
    const state = dfa.states.find((s) => s.depth === 2 && s.outputs.length > 0)!;
    state.outputs = [];
    state.accepting = false;
    const report = validateAutomaton(dfa, { entries });
    expect(failedChecks(report)).toContain("registered patterns recognised exactly (no misses, no false accepts)");
  });

  it("a pattern that the automaton accepts but the dictionary does not contain (false accept)", () => {
    const dfa = buildAutomaton([...entries, entry("extra", "never registered")]);
    const report = validateAutomaton(dfa, { entries }); // validated against a dictionary WITHOUT "extra"
    expect(failedChecks(report)).toContain("registered patterns recognised exactly (no misses, no false accepts)");
  });
});

// ------------------------------------------------------------------------------------------
// Differential test: the DFA against a brute-force oracle that uses no automaton at all.
// ------------------------------------------------------------------------------------------
describe("differential test against a brute-force oracle (random automata and inputs)", () => {
  const rand = seededRandom(20261110);
  const pick = <T,>(items: readonly T[]) => items[Math.floor(rand() * items.length)]!;

  function trial() {
    const alphabetSize = 2 + Math.floor(rand() * 4); // 2..5 tokens: small alphabets force many failure links
    const alphabet = Array.from({ length: alphabetSize }, (_, i) => `t${i}`);
    const count = 1 + Math.floor(rand() * 12);
    const entriesHere: DfaDictionaryEntry[] = Array.from({ length: count }, (_, i) => entry(`e${i}`, Array.from({ length: 1 + Math.floor(rand() * 4) }, () => pick(alphabet)).join(" ")));
    const sentence = Array.from({ length: Math.floor(rand() * 30) }, () => (rand() < 0.12 ? "zz" : pick(alphabet)));
    return { entriesHere, sentence };
  }

  function oracle(entriesHere: DfaDictionaryEntry[], sentence: string[]) {
    const registry = new Map<string, Set<string>>();
    for (const e of entriesHere) (registry.get(e.term) ?? registry.set(e.term, new Set()).get(e.term)!).add(e.id);
    const found: Array<{ start: number; end: number; ids: string }> = [];
    for (let start = 0; start < sentence.length; start++) {
      for (let end = start; end < sentence.length; end++) {
        const ids = registry.get(sentence.slice(start, end + 1).join(" "));
        if (ids) found.push({ start, end, ids: [...ids].sort().join(",") });
      }
    }
    return found;
  }

  it("reports exactly the occurrences a naive scan finds, in 1,500 random trials", () => {
    for (let n = 0; n < 1500; n++) {
      const { entriesHere, sentence } = trial();
      const dfa = buildAutomaton(entriesHere);
      const expected = oracle(entriesHere, sentence).map((o) => `${o.start}-${o.end}:${o.ids}`).sort();
      const actual = findHits(dfa, sentence).map((h) => `${h.startTokenIndex}-${h.endTokenIndex}:${dfa.states[h.stateIndex]!.outputs.map((o) => o.entryId).sort().join(",")}`).sort();
      expect(actual, `trial ${n}: ${JSON.stringify({ entriesHere: entriesHere.map((e) => e.term), sentence })}`).toEqual(expected);
    }
  });

  it("the 'maximal' policy equals 'not contained in any other occurrence', in 1,500 random trials", async () => {
    const { executeDFA } = await import("./dfaExecutor");
    const { preprocessText } = await import("../../../preprocessing/services/preprocessingService");
    for (let n = 0; n < 1500; n++) {
      const { entriesHere, sentence } = trial();
      const dfa = buildAutomaton(entriesHere);
      const all = oracle(entriesHere, sentence);
      const expected = all
        .filter((h) => !all.some((g) => g !== h && g.start <= h.start && g.end >= h.end))
        .map((o) => `${o.start}-${o.end}:${o.ids}`)
        .sort();
      const result = executeDFA(preprocessText(sentence.join(" ")), dfa);
      const actual = result.matches.map((m) => `${m.startTokenIndex}-${m.endTokenIndex}:${[...m.entryIds].sort().join(",")}`).sort();
      expect(actual, `trial ${n}`).toEqual(expected);
      expect(result.totalTokensProcessed).toBe(sentence.length === 0 ? 0 : sentence.length);
    }
  });

  it("the trace replays exactly the full transition table in every trial", async () => {
    const { executeDFA } = await import("./dfaExecutor");
    const { preprocessText } = await import("../../../preprocessing/services/preprocessingService");
    const { buildDenseTable } = await import("./transitionResolver");
    for (let n = 0; n < 300; n++) {
      const { entriesHere, sentence } = trial();
      if (sentence.length === 0) continue;
      const dfa = buildAutomaton(entriesHere);
      const dense = buildDenseTable(dfa);
      let state = 0;
      const { trace } = executeDFA(preprocessText(sentence.join(" ")), dfa);
      for (const row of trace) {
        const tokenId = dfa.alphabet.get(row.token) ?? -1;
        expect(row.currentStateId).toBe(dfa.states[state]!.id);
        state = dense.get(state, tokenId);
        expect(row.nextStateId).toBe(dfa.states[state]!.id);
      }
    }
  });
});
