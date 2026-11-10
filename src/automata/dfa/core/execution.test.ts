import { describe, expect, it } from "vitest";
import { buildAutomaton, buildAutomatonFromPatterns } from "./dfaBuilder";
import { buildDenseTable, failurePath, nextState, resolveTransition } from "./transitionResolver";
import { applyMatchPolicy } from "./matchCollector";
import { executeDFA, findHits } from "./dfaExecutor";
import { preprocessText } from "../../../preprocessing/services/preprocessingService";
import { entry, pattern } from "../../../test/dfaFixtures";
import type { RawHit } from "../types";

// The classic automaton: patterns "a b c" (P1), "b c d" (P2), "c" (P3) over tokens a..d.
const classic = buildAutomatonFromPatterns([pattern("P1", "a b c"), pattern("P2", "b c d"), pattern("P3", "c")]);
const tok = (t: string) => classic.alphabet.get(t) ?? -1;
const stateId = (i: number) => classic.states[i]!.id;

describe("transition resolution δ(q, a)", () => {
  it("DIRECT: uses the explicit edge when the state has one", () => {
    const r = resolveTransition(classic.states, 0, tok("a"));
    expect([stateId(r.next), r.type, r.failureHops]).toEqual(["q1", "DIRECT", 0]);
  });

  it("FAILURE: follows failure links to an edge (reading 'a b c' then 'd' continues into 'b c d')", () => {
    const r = resolveTransition(classic.states, 3, tok("d")); // q3 = "a b c"; q3 has no 'd' edge; failure(q3) = q5 = "b c" which does
    expect([stateId(r.next), r.type, r.failureHops]).toEqual(["q6", "FAILURE", 1]);
    expect(failurePath(classic.states, 3, tok("d")).map(stateId)).toEqual(["q5"]);
  });

  it("FAILURE across several links", () => {
    const r = resolveTransition(classic.states, 2, tok("a")); // q2 = "a b": no 'a' edge; fails to q4 ("b") then q0, which has 'a'
    expect([stateId(r.next), r.type, r.failureHops]).toEqual(["q1", "FAILURE", 2]);
    expect(failurePath(classic.states, 2, tok("a")).map(stateId)).toEqual(["q4", "q0"]);
  });

  it("ROOT_FALLBACK: a known token with no edge anywhere on the chain returns to q0", () => {
    const r = resolveTransition(classic.states, 1, tok("d")); // q1 = "a": no 'd' edge; q0 has none either
    expect([stateId(r.next), r.type, r.failureHops]).toEqual(["q0", "ROOT_FALLBACK", 1]);
  });

  it("ROOT_FALLBACK: an unknown token is the symbol ⊥ and always leads to q0", () => {
    for (const s of classic.states) {
      expect(resolveTransition(classic.states, s.index, -1)).toEqual({ next: 0, type: "ROOT_FALLBACK", failureHops: 0 });
      expect(nextState(classic.states, s.index, -1)).toBe(0);
    }
  });

  it("is a total function equal to the independently built full table, for every (state, token)", () => {
    const dense = buildDenseTable(classic);
    for (const s of classic.states) {
      for (let a = 0; a < classic.alphabetTokens.length; a++) {
        expect(nextState(classic.states, s.index, a)).toBe(dense.get(s.index, a));
        expect(resolveTransition(classic.states, s.index, a).next).toBe(dense.get(s.index, a));
      }
    }
  });

  it("gives exactly one next state per input: repeated calls agree", () => {
    for (const s of classic.states) for (let a = -1; a < classic.alphabetTokens.length; a++) expect(nextState(classic.states, s.index, a)).toBe(nextState(classic.states, s.index, a));
  });
});

describe("match policy", () => {
  const hit = (start: number, end: number, stateIndex = 1): RawHit => ({ startTokenIndex: start, endTokenIndex: end, stateIndex });
  const range = (hits: RawHit[]) => hits.map((h) => [h.startTokenIndex, h.endTokenIndex]);

  it("'all' keeps every occurrence, ordered by start then longest first", () => {
    expect(range(applyMatchPolicy([hit(2, 2), hit(0, 2), hit(0, 1), hit(1, 1)], "all"))).toEqual([[0, 2], [0, 1], [1, 1], [2, 2]]);
  });
  it("'maximal' drops occurrences fully inside a longer one", () => {
    expect(range(applyMatchPolicy([hit(0, 2), hit(0, 1), hit(1, 1), hit(2, 2)], "maximal"))).toEqual([[0, 2]]);
  });
  it("'maximal' keeps partially overlapping occurrences: neither makes the other redundant", () => {
    expect(range(applyMatchPolicy([hit(0, 1), hit(1, 2)], "maximal"))).toEqual([[0, 1], [1, 2]]);
  });
  it("'maximal' keeps separate occurrences of the same pattern", () => {
    expect(range(applyMatchPolicy([hit(0, 0), hit(1, 1), hit(2, 2)], "maximal"))).toEqual([[0, 0], [1, 1], [2, 2]]);
  });
  it("handles chains of containment and empty input", () => {
    expect(range(applyMatchPolicy([hit(0, 5), hit(2, 7), hit(2, 3), hit(6, 7)], "maximal"))).toEqual([[0, 5], [2, 7]]);
    expect(applyMatchPolicy([], "maximal")).toEqual([]);
  });
  it("does not modify its input", () => {
    const input = [hit(1, 1), hit(0, 1)];
    applyMatchPolicy(input, "maximal");
    expect(range(input)).toEqual([[1, 1], [0, 1]]);
  });
});

describe("executeDFA", () => {
  const dfa = buildAutomaton([
    entry("no-cap", "no cap"),
    entry("no-way", "no way"),
    entry("noob", "noob"),
    entry("cap", "cap"),
    entry("bro", "bro"),
    entry("fire", "fire"),
    entry("main-character", "main character"),
    entry("main-character-energy", "main character energy"),
    entry("energy", "energy"),
    entry("touch-grass", "touch grass"),
    entry("let-him-cook", "let him cook"),
    entry("rizz", "rizz", ["riz"]),
    entry("bet", "bet"),
  ]);
  const run = (text: string, options = {}) => executeDFA(preprocessText(text), dfa, options);
  const summary = (text: string, options = {}) => run(text, options).matches.map((m) => `${m.matchedText}:${m.entryIds.join("+")}`);

  it("recognises the brief's example sentence and keeps original positions", () => {
    const result = run("No cap, bro! That outfit is fire.");
    expect(result.status).toBe("MATCH_FOUND");
    expect(result.matches.map((m) => [m.matchedText, m.entryIds[0], m.startTokenIndex, m.endTokenIndex, m.originalStart, m.originalEnd])).toEqual([
      ["No cap", "no-cap", 0, 1, 0, 6],
      ["bro", "bro", 2, 2, 8, 11],
      ["fire", "fire", 6, 6, 28, 32], // "No cap, bro! That outfit is fire." → f at index 28, e at 31
    ]);
    expect(result.totalMatches).toBe(3);
    expect(result.totalTokensProcessed).toBe(7);
  });

  it("recognises single-word and multi-word expressions", () => {
    expect(summary("rizz")).toEqual(["rizz:rizz"]);
    expect(summary("touch grass")).toEqual(["touch grass:touch-grass"]);
    expect(summary("let him cook")).toEqual(["let him cook:let-him-cook"]);
    expect(summary("main character energy")).toEqual(["main character energy:main-character-energy"]);
  });

  it("reports every occurrence of a repeated expression with its own position", () => {
    const result = run("Bro, bro, bro!");
    expect(result.matches.map((m) => [m.startTokenIndex, m.originalStart, m.originalEnd])).toEqual([[0, 0, 3], [1, 5, 8], [2, 10, 13]]);
  });

  it("matches whole tokens only: no 'bet' inside 'better', no 'cap' inside 'captain'", () => {
    expect(run("a better captain").status).toBe("NO_MATCH");
    expect(summary("bet better betting")).toEqual(["bet:bet"]);
  });

  it("is not affected by case, punctuation, spacing or newlines (Phase 03 normalisation)", () => {
    for (const text of ["RIZZ", "RiZz", "rizz!", "(rizz)", "  rizz  ", "\nrizz\n"]) expect(summary(text), text).toEqual([`${text.trim().replace(/[()!]/g, "")}:rizz`]);
    expect(summary("NO\n\n  CAP")).toEqual(["NO\n\n  CAP:no-cap"]);
    expect(summary("no-cap")).toEqual(["no-cap:no-cap"]);
  });

  it("finds expressions through alternative spellings", () => {
    expect(summary("that has riz")).toEqual(["riz:rizz"]);
  });

  it("prefers the longer expression and drops the ones inside it ('maximal', the default)", () => {
    expect(summary("main character energy")).toEqual(["main character energy:main-character-energy"]);
    expect(summary("no cap")).toEqual(["no cap:no-cap"]); // "cap" is inside "no cap"
  });

  it("reports every occurrence under the 'all' policy", () => {
    const result = run("main character energy", { matchPolicy: "all" });
    expect(result.matches.map((m) => m.normalizedPattern.join(" "))).toEqual(["main character energy", "main character", "energy"]);
    expect(result.candidateMatches).toBe(3);
    expect(result.policy).toBe("all");
  });

  it("keeps partially overlapping expressions", () => {
    const overlap = buildAutomaton([entry("a", "no cap"), entry("b", "cap bro")]);
    const r = executeDFA(preprocessText("no cap bro"), overlap);
    expect(r.matches.map((m) => m.matchedText)).toEqual(["no cap", "cap bro"]);
  });

  it("returns NO_MATCH, not an error, for ordinary sentences", () => {
    for (const text of ["I am going to university.", "Today is a beautiful day.", "Unicode ünïcödé 你好 🔥"]) {
      const r = run(text);
      expect(r.status, text).toBe("NO_MATCH");
      expect(r.matches).toEqual([]);
      expect(r.totalTokensProcessed).toBeGreaterThan(0);
    }
  });

  it("returns EMPTY_INPUT for empty, whitespace-only, punctuation-only and emoji-only input", () => {
    for (const text of ["", "   ", "\n\n", "!!!", "🔥🔥"]) {
      const r = run(text);
      expect(r.status, JSON.stringify(text)).toBe("EMPTY_INPUT");
      expect(r.trace).toEqual([]);
      expect(r.finalStateId).toBe(r.initialStateId);
    }
  });

  it("returns INVALID_INPUT for rejected preprocessing and for malformed objects, without throwing", () => {
    expect(executeDFA(preprocessText(null as unknown as string), dfa).status).toBe("INVALID_INPUT");
    expect(executeDFA(preprocessText("a".repeat(300_000)), dfa).status).toBe("INVALID_INPUT");
    for (const bad of [null, undefined, 42, "rizz", {}, { originalText: "x", status: "SUCCESS", tokens: ["a"], tokenDetails: [] }]) {
      expect(executeDFA(bad as never, dfa).status).toBe("INVALID_INPUT");
    }
  });

  it("handles unknown tokens, long input and Unicode without crashing", () => {
    const long = Array.from({ length: 5000 }, (_, i) => (i % 50 === 0 ? "no cap" : "zzz")).join(" ");
    const r = run(long);
    expect(r.status).toBe("MATCH_FOUND");
    expect(r.totalMatches).toBe(100);
    expect(r.totalTokensProcessed).toBe(100 * 2 + 4900);
    expect(run("Привет мир café 😭").status).toBe("NO_MATCH");
  });

  it("is deterministic", () => {
    expect(run("No cap, bro! Main character energy.")).toEqual(run("No cap, bro! Main character energy."));
  });

  it("does not depend on tracing: the same matches with the trace turned off", () => {
    const text = "No cap, bro! Let him cook. Main character energy, riz, bet.";
    const withTrace = run(text);
    const without = run(text, { trace: false });
    expect(without.matches).toEqual(withTrace.matches);
    expect(without.trace).toEqual([]);
    expect(without.finalStateId).toBe(withTrace.finalStateId);
  });

  it("agrees with the lightweight findHits walk", () => {
    const text = "no cap bro touch grass main character energy";
    const pre = preprocessText(text);
    const hits = findHits(dfa, pre.tokens).sort((a, b) => a.startTokenIndex - b.startTokenIndex || b.endTokenIndex - a.endTokenIndex);
    const all = executeDFA(pre, dfa, { matchPolicy: "all" });
    expect(all.matches.map((m) => [m.startTokenIndex, m.endTokenIndex, m.acceptingStateId])).toEqual(hits.map((h) => [h.startTokenIndex, h.endTokenIndex, dfa.states[h.stateIndex]!.id]));
  });
});

describe("execution trace is real", () => {
  const dfa = buildAutomatonFromPatterns([pattern("P1", "a b c"), pattern("P2", "b c d"), pattern("P3", "c")]);

  it("has one row per token, and each row starts where the previous one ended", () => {
    const pre = preprocessText("a b c d x a");
    const { trace, finalStateId, initialStateId } = executeDFA(pre, dfa);
    expect(trace).toHaveLength(6);
    expect(trace.map((t) => t.step)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(trace.map((t) => t.token)).toEqual(pre.tokens);
    expect(trace[0]!.currentStateId).toBe(initialStateId);
    for (let i = 1; i < trace.length; i++) expect(trace[i]!.currentStateId).toBe(trace[i - 1]!.nextStateId);
    expect(trace.at(-1)!.nextStateId).toBe(finalStateId);
  });

  it("every row is exactly what the transition function gives, and uses all three transition types", () => {
    const pre = preprocessText("a b c d x a");
    const { trace } = executeDFA(pre, dfa);
    const idToIndex = new Map(dfa.states.map((s) => [s.id, s.index]));
    for (const row of trace) {
      const r = resolveTransition(dfa.states, idToIndex.get(row.currentStateId)!, dfa.alphabet.get(row.token) ?? -1);
      expect(row.nextStateId).toBe(dfa.states[r.next]!.id);
      expect(row.transitionType).toBe(r.type);
      expect(row.inAlphabet).toBe(dfa.alphabet.has(row.token));
    }
    expect(trace.map((t) => t.transitionType)).toEqual(["DIRECT", "DIRECT", "DIRECT", "FAILURE", "ROOT_FALLBACK", "DIRECT"]);
    expect(trace[3]!.failurePath).toEqual(["q5"]);
    expect(trace[4]).toMatchObject({ token: "x", inAlphabet: false, nextStateId: "q0" });
  });

  it("marks accepting states and lists the entries that end at each token", () => {
    const { trace } = executeDFA(preprocessText("a b c d"), dfa);
    expect(trace.map((t) => [t.isAccepting, t.acceptedEntryIds])).toEqual([
      [false, []],
      [false, []],
      [true, ["P1", "P3"]], // "a b c" and the shorter "c" end together
      [true, ["P2"]], // failure into "b c d"
    ]);
  });

  it("only accepts on states that really end a registered pattern", () => {
    const { trace } = executeDFA(preprocessText("a b c d x c"), dfa);
    for (const row of trace) {
      if (!row.isAccepting) expect(row.acceptedEntryIds).toEqual([]);
      else expect(row.acceptedEntryIds.length).toBeGreaterThan(0);
    }
  });
});
