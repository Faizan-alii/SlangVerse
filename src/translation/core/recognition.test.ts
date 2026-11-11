import { describe, expect, it } from "vitest";
import { buildSlangDFA, executeSlangDFA } from "../../automata/dfa";
import { buildRegexEngine, executeSlangRegex } from "../../regex";
import { preprocessText } from "../../preprocessing";
import { createRecognitionEngines, runRecognition } from "./recognitionCoordinator";
import { reconcileMatches } from "./matchReconciler";
import type { EngineRun, RecognitionEngines, RecognizedSpan } from "../types";
import { sampleDictionary } from "../../test/translationFixtures";

const dictionary = sampleDictionary();
const automaton = buildSlangDFA(dictionary.entries);
const regex = buildRegexEngine(dictionary.entries);
const engines = createRecognitionEngines(automaton, regex);
const outcome = (text: string, e: RecognitionEngines = engines) => runRecognition(preprocessText(text), e);

describe("recognition coordinator", () => {
  it("runs both real engines on the same preprocessing result", () => {
    const pre = preprocessText("No cap, bro! That outfit is fire.");
    const seen: unknown[] = [];
    const spy: RecognitionEngines = {
      dfa: (input) => (seen.push(input), engines.dfa(input)),
      regex: (input) => (seen.push(input), engines.regex(input)),
    };
    const result = runRecognition(pre, spy);
    expect(seen).toHaveLength(2);
    expect(seen[0]).toBe(pre);
    expect(seen[1]).toBe(pre); // the very same object: no second preprocessing
    expect(result.dfa.status).toBe("OK");
    expect(result.regex.status).toBe("OK");
    expect(result.dfa.engineStatus).toBe("MATCH_FOUND");
    expect(result.regex.engineStatus).toBe("MATCH_FOUND");
  });

  it("converts both engines to the same span shape with entry ids and positions", () => {
    const { dfa, regex: rx } = outcome("No cap, bro!");
    const shape = (spans: RecognizedSpan[]) => spans.map((s) => [s.normalizedPattern, s.entryIds.join("+"), s.startTokenIndex, s.endTokenIndex, s.originalStart, s.originalEnd, s.matchedText]);
    expect(shape(dfa.spans)).toEqual(shape(rx.spans));
    expect(shape(dfa.spans)).toContainEqual(["no cap", "no-cap", 0, 1, 0, 6, "No cap"]);
    expect(shape(dfa.spans)).toContainEqual(["bro", "bro", 2, 2, 8, 11, "bro"]);
  });

  it("uses every occurrence from both engines (nothing is hidden before the translation layer)", () => {
    const { dfa, regex: rx } = outcome("Main Character Energy");
    expect(dfa.spans.map((s) => s.normalizedPattern).sort()).toEqual(["main", "main character", "main character energy"]);
    expect(rx.spans.map((s) => s.normalizedPattern).sort()).toEqual(["main", "main character", "main character energy"]);
  });

  it("keeps engine references (DFA state, Regex pattern id)", () => {
    const { dfa, regex: rx } = outcome("rizz");
    expect(dfa.spans[0]!.reference).toMatch(/^q\d+$/);
    expect(rx.spans[0]!.reference).toMatch(/^rx\d+$/);
  });

  it("is deterministic and does not change the input", () => {
    const pre = preprocessText("no cap bro");
    const snapshot = JSON.stringify(pre);
    const a = runRecognition(pre, engines);
    const b = runRecognition(pre, engines);
    expect(JSON.stringify(a.dfa.spans)).toBe(JSON.stringify(b.dfa.spans));
    expect(JSON.stringify(pre)).toBe(snapshot);
  });

  it("marks a throwing engine FAILED and still returns the other engine's results", () => {
    const failing: RecognitionEngines = { dfa: () => { throw new Error("dfa exploded"); }, regex: engines.regex };
    const r = outcome("no cap", failing);
    expect(r.dfa.status).toBe("FAILED");
    expect(r.dfa.error).toBe("dfa exploded");
    expect(r.dfa.spans).toEqual([]);
    expect(r.regex.status).toBe("OK");
    expect(r.regex.spans).toHaveLength(2);

    const other: RecognitionEngines = { dfa: engines.dfa, regex: () => { throw new Error("regex exploded"); } };
    const r2 = outcome("no cap", other);
    expect(r2.regex.status).toBe("FAILED");
    expect(r2.dfa.status).toBe("OK");
  });

  it("treats an INVALID_INPUT engine status as a failure", () => {
    const damaged: RecognitionEngines = { dfa: engines.dfa, regex: (input) => executeSlangRegex(input, {} as never) };
    const r = outcome("no cap", damaged);
    expect(r.regex.status).toBe("FAILED");
    expect(r.regex.engineStatus).toBe("INVALID_INPUT");
    expect(r.dfa.status).toBe("OK");
  });

  it("drops invalid spans an engine reports, with a warning, instead of trusting them", () => {
    const lying: RecognitionEngines = {
      dfa: (input) => {
        const real = executeSlangDFA(input, automaton, { matchPolicy: "all", trace: false });
        return { ...real, matches: [...real.matches, { ...real.matches[0]!, startTokenIndex: 40, endTokenIndex: 41 }, { ...real.matches[0]!, originalEnd: 9999 }, { ...real.matches[0]!, normalizedPattern: ["wrong"] }, { ...real.matches[0]!, entryIds: [] }] };
      },
      regex: engines.regex,
    };
    const r = outcome("no cap", lying);
    expect(r.dfa.spans.map((s) => s.normalizedPattern)).toEqual(["no cap", "cap"]);
    expect(r.dfa.warnings.filter((w) => w.startsWith("Ignored an invalid match"))).toHaveLength(4);
  });

  it("ignores Regex matches that have no original position, with a warning", () => {
    const noPositions: RecognitionEngines = {
      dfa: engines.dfa,
      regex: (input) => {
        const real = executeSlangRegex(input, regex, { overlapPolicy: "all" });
        return { ...real, rawMatches: real.rawMatches.map((m) => ({ ...m, originalStart: undefined, originalEnd: undefined })) };
      },
    };
    const r = outcome("bro", noPositions);
    expect(r.regex.spans).toEqual([]);
    expect(r.regex.warnings.join(" ")).toMatch(/could not give its original position/);
  });
});

const span = (engine: "DFA" | "REGEX", pattern: string, start: number, end: number, ids: string[], first = 0, last = 0): RecognizedSpan => ({
  engine, entryIds: ids, normalizedPattern: pattern, startTokenIndex: first, endTokenIndex: last, originalStart: start, originalEnd: end, matchedText: pattern, reference: engine === "DFA" ? "q1" : "rx00001",
});
const run = (engine: "DFA" | "REGEX", spans: RecognizedSpan[], status: "OK" | "FAILED" = "OK"): EngineRun => ({ engine, status, engineStatus: status === "OK" ? "MATCH_FOUND" : "ERROR", spans, warnings: [], milliseconds: 0 });

describe("match reconciliation", () => {
  it("merges the same occurrence from both engines into one BOTH match", () => {
    const r = reconcileMatches({ dfa: run("DFA", [span("DFA", "bro", 0, 3, ["bro"])]), regex: run("REGEX", [span("REGEX", "bro", 0, 3, ["bro"])]) });
    expect(r.matches).toHaveLength(1);
    expect(r.matches[0]!.recognitionSource).toBe("BOTH");
    expect(r.matches[0]!.dfaReference).toBe("q1");
    expect(r.matches[0]!.regexPatternId).toBe("rx00001");
    expect(r.agreement).toEqual({ both: 1, dfaOnly: 0, regexOnly: 0 });
    expect(r.warnings).toEqual([]);
  });

  it("reports DFA_ONLY and REGEX_ONLY and warns about the disagreement when both engines ran", () => {
    const r = reconcileMatches({ dfa: run("DFA", [span("DFA", "bro", 0, 3, ["bro"])]), regex: run("REGEX", [span("REGEX", "fire", 5, 9, ["fire"], 1, 1)]) });
    expect(r.matches.map((m) => m.recognitionSource)).toEqual(["DFA_ONLY", "REGEX_ONLY"]);
    expect(r.agreement).toEqual({ both: 0, dfaOnly: 1, regexOnly: 1 });
    expect(r.warnings).toHaveLength(2);
    expect(r.warnings[0]).toMatch(/Only the DFA recognised "bro"/);
    expect(r.warnings[1]).toMatch(/Only the Regex engine recognised "fire"/);
  });

  it("does not repeat per-match disagreement warnings when one engine failed", () => {
    const r = reconcileMatches({ dfa: run("DFA", [span("DFA", "bro", 0, 3, ["bro"])]), regex: run("REGEX", [], "FAILED") });
    expect(r.matches[0]!.recognitionSource).toBe("DFA_ONLY");
    expect(r.warnings).toEqual([]);
  });

  it("treats a repeated word as separate occurrences", () => {
    const a = (e: "DFA" | "REGEX") => [span(e, "bro", 0, 3, ["bro"], 0, 0), span(e, "bro", 5, 8, ["bro"], 1, 1)];
    const r = reconcileMatches({ dfa: run("DFA", a("DFA")), regex: run("REGEX", a("REGEX")) });
    expect(r.matches).toHaveLength(2);
    expect(r.matches.map((m) => m.originalStart)).toEqual([0, 5]);
    expect(new Set(r.matches.map((m) => m.matchId)).size).toBe(2);
  });

  it("keeps different patterns at the same place as different matches", () => {
    const both = [span("DFA", "main", 0, 4, ["main"]), span("DFA", "main character", 0, 14, ["main-character"], 0, 1)];
    const r = reconcileMatches({ dfa: run("DFA", both), regex: run("REGEX", both.map((s) => ({ ...s, engine: "REGEX" as const }))) });
    expect(r.matches).toHaveLength(2);
    expect(r.matches[0]!.normalizedPattern).toBe("main character"); // longer first at the same start
  });

  it("keeps the union of entry ids and reports it when the engines disagree about them", () => {
    const r = reconcileMatches({ dfa: run("DFA", [span("DFA", "op", 0, 2, ["op"])]), regex: run("REGEX", [span("REGEX", "op", 0, 2, ["op", "overpowered"])]) });
    expect(r.matches[0]!.dictionaryEntryIds).toEqual(["op", "overpowered"]);
    expect(r.matches[0]!.recognitionSource).toBe("BOTH");
    expect(r.warnings[0]).toMatch(/different dictionary entries/);
  });

  it("returns nothing for two empty runs and orders matches by position", () => {
    expect(reconcileMatches({ dfa: run("DFA", []), regex: run("REGEX", []) }).matches).toEqual([]);
    const r = reconcileMatches({ dfa: run("DFA", [span("DFA", "fire", 9, 13, ["fire"], 3, 3), span("DFA", "bro", 0, 3, ["bro"])]), regex: run("REGEX", []) });
    expect(r.matches.map((m) => m.originalStart)).toEqual([0, 9]);
  });

  it("with the real engines on the real fixture, every occurrence is confirmed by both", () => {
    const r = reconcileMatches(outcome("No cap, bro! That outfit is fire. Main Character Energy"));
    expect(r.agreement.dfaOnly).toBe(0);
    expect(r.agreement.regexOnly).toBe(0);
    expect(r.agreement.both).toBe(r.matches.length);
    expect(r.matches.length).toBeGreaterThanOrEqual(6);
  });
});
