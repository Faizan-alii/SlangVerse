import { describe, expect, it } from "vitest";
import { createTranslator, translateText } from "../index";
import { createRecognitionEngines } from "../core/recognitionCoordinator";
import { buildSlangDFA } from "../../automata/dfa";
import { buildRegexEngine } from "../../regex";
import { preprocessText } from "../../preprocessing";
import type { RecognitionEngines } from "../types";
import { sampleDictionary } from "../../test/translationFixtures";

const dictionary = sampleDictionary();
const translator = createTranslator(dictionary);
const t = (text: string) => translator.translate(text);
const real = createRecognitionEngines(buildSlangDFA(dictionary.entries), buildRegexEngine(dictionary.entries));

describe("brief scenarios (fixture dictionary written in the dictionary's own style)", () => {
  it("A: several slang expressions, one translated sentence, no duplicates from two engines", () => {
    const r = t("No cap, bro! That outfit is fire.");
    expect(r.status).toBe("TRANSLATED");
    expect(r.translatedText).toBe("No lie, friend! That outfit is amazing.");
    expect(r.matches.map((m) => [m.matchedText, m.recognitionSource, m.replacementText])).toEqual([
      ["No cap", "BOTH", "No lie"],
      ["bro", "BOTH", "friend"],
      ["fire", "BOTH", "amazing"],
    ]);
    expect(r.totalSlangOccurrences).toBe(3);
    expect(r.processingSummary).toMatchObject({ dfaMatches: 4, regexMatches: 4, reconciledMatches: 4, confirmedByBoth: 4, totalMatches: 3, suppressedMatches: 1, replacedMatches: 3 });
    expect(r.suppressedMatches.map((s) => [s.match.matchedText, s.reason])).toEqual([["cap", "contained"]]);
  });

  it("B: no slang leaves the sentence unchanged", () => {
    const r = t("I am studying computer science today.");
    expect(r.status).toBe("NO_SLANG_FOUND");
    expect(r.translatedText).toBe("I am studying computer science today.");
    expect(r.matches).toEqual([]);
    expect(r.dfaStatus).toBe("NO_MATCH");
    expect(r.regexStatus).toBe("NO_MATCH");
  });

  it("C: repeated slang is tracked independently with correct positions", () => {
    const r = t("Bro, bro, that was fire!");
    expect(r.translatedText).toBe("Friend, friend, that was amazing!");
    expect(r.matches.map((m) => [m.matchedText, m.originalStart, m.originalEnd, m.startTokenIndex])).toEqual([
      ["Bro", 0, 3, 0],
      ["bro", 5, 8, 1],
      ["fire", 19, 23, 4],
    ]);
    expect(new Set(r.matches.map((m) => m.matchId)).size).toBe(3);
  });

  it("D: a multi-word expression is replaced as a whole", () => {
    const r = t("No cap, he let him cook.");
    expect(r.translatedText).toBe("No lie, he let someone continue.");
    expect(r.matches.map((m) => m.matchedText)).toEqual(["No cap", "let him cook"]);
  });

  it("E: overlapping slang keeps the raw results and selects the longest", () => {
    const r = t("Main Character Energy");
    expect(r.matches).toHaveLength(1);
    expect(r.matches[0]!.normalizedPattern).toBe("main character energy");
    expect(r.translatedText).toBe("Confidence that makes you feel like the lead in your own story");
    expect(r.suppressedMatches).toHaveLength(2);
    expect(r.processingSummary).toMatchObject({ dfaMatches: 3, regexMatches: 3, reconciledMatches: 3 });
  });

  it("F: unknown expressions stay unchanged and are not an error", () => {
    const r = t("This expression is not in our dictionary.");
    expect(r.status).toBe("NO_SLANG_FOUND");
    expect(r.translatedText).toBe("This expression is not in our dictionary.");
    expect(r.warnings).toEqual([]);
  });

  it("G: punctuation and capitalisation are preserved", () => {
    const r = t("BRO!!! No Cap??? That's fire!!!");
    expect(r.translatedText).toBe("FRIEND!!! No lie??? That's amazing!!!");
    expect(r.translatedText).not.toMatch(/ {2}|\s[!?]/);
  });

  it("H: a mixed sentence changes only the slang", () => {
    const r = t("I think this movie is mid, but the ending was fire.");
    expect(r.translatedText).toBe("I think this movie is average, but the ending was amazing.");
  });

  it("I: an ambiguous meaning uses the primary sense, flags it and keeps the alternatives", () => {
    const r = t("She has too much rizz.");
    expect(r.translatedText).toBe("She has too much charm.");
    expect(r.matches[0]).toMatchObject({ isAmbiguous: true, primaryEntryId: "rizz" });
    expect(r.matches[0]!.meanings.map((m) => m.meaning)).toEqual(["Charm; the ability to attract a romantic interest.", "To flirt successfully."]);
    expect(r.processingSummary.ambiguousMatches).toBe(1);
  });
});

describe("result details", () => {
  it("keeps the original text unchanged and exposes the preprocessing it reused", () => {
    const input = "No cap, bro!";
    const r = t(input);
    expect(r.originalText).toBe(input);
    expect(r.preprocessing.originalText).toBe(input);
    expect(r.preprocessing.tokens).toEqual(["no", "cap", "bro"]);
    expect(r.matches[0]!.translatedStart).toBe(0);
  });

  it("is deterministic", () => {
    const strip = (r: ReturnType<typeof t>) => JSON.stringify({ ...r, timings: null });
    expect(strip(t("No cap, bro! fire"))).toBe(strip(t("No cap, bro! fire")));
  });

  it("translates a Phase 03 result without preprocessing again", () => {
    const pre = preprocessText("rizz");
    expect(translator.translatePreprocessed(pre).translatedText).toBe("charm");
    expect(translator.translatePreprocessed(pre).preprocessing).toBe(pre);
  });

  it("can report matches without rewriting (replace: false)", () => {
    const r = translator.translate("No cap, bro!", { replace: false });
    expect(r.translatedText).toBe("No cap, bro!");
    expect(r.matches).toHaveLength(2);
    expect(r.status).toBe("NO_SLANG_FOUND");
  });

  it("supports another overlap policy", () => {
    const r = translator.translate("Main Character Energy", { overlapPolicy: "leftmost-longest" });
    expect(r.overlapPolicy).toBe("leftmost-longest");
    expect(r.matches).toHaveLength(1);
  });

  it("the one-shot helper gives the same answer", () => {
    expect(translateText("rizz", dictionary).translatedText).toBe("charm");
  });

  it("records timings from real measurements", () => {
    const r = t("No cap, bro!");
    expect(r.timings.totalMilliseconds).toBeGreaterThan(0);
    expect(r.timings.recognitionMilliseconds).toBeGreaterThan(0);
  });
});

describe("statuses and error handling", () => {
  it("EMPTY_INPUT for blank text", () => {
    for (const text of ["", "   ", "\n\t"]) {
      const r = t(text);
      expect(r.status, JSON.stringify(text)).toBe("EMPTY_INPUT");
      expect(r.translatedText).toBe(text);
      expect(r.matches).toEqual([]);
    }
  });

  it("FAILED for input that is not text, and the original is kept", () => {
    const r = translator.translate(123 as unknown as string);
    expect(r.status).toBe("FAILED");
    expect(r.warnings.length).toBeGreaterThan(0);
  });

  it("NO_SLANG_FOUND for text without words", () => {
    const r = t("!!! 😀");
    expect(r.status).toBe("NO_SLANG_FOUND");
    expect(r.translatedText).toBe("!!! 😀");
    expect(r.warnings[0]).toMatch(/no words/i);
  });

  it("PARTIAL when the DFA fails: Regex results are used, and the failure is reported", () => {
    const engines: RecognitionEngines = { dfa: () => { throw new Error("dfa down"); }, regex: real.regex };
    const r = translator.translate("No cap, bro!", { engines });
    expect(r.status).toBe("PARTIAL");
    expect(r.translatedText).toBe("No lie, friend!");
    expect(r.engines.dfa).toMatchObject({ status: "FAILED", engineStatus: "ERROR", error: "dfa down", matches: 0 });
    expect(r.engines.regex.status).toBe("OK");
    expect(r.matches.every((m) => m.recognitionSource === "REGEX_ONLY")).toBe(true);
    expect(r.warnings.join(" ")).toMatch(/DFA engine failed.*incomplete/);
    expect(r.warnings.join(" ")).not.toMatch(/Only the Regex engine/); // not repeated per match
  });

  it("PARTIAL when the Regex engine fails", () => {
    const engines: RecognitionEngines = { dfa: real.dfa, regex: () => { throw new Error("regex down"); } };
    const r = translator.translate("No cap, bro!", { engines });
    expect(r.status).toBe("PARTIAL");
    expect(r.matches.every((m) => m.recognitionSource === "DFA_ONLY")).toBe(true);
    expect(r.warnings.join(" ")).toMatch(/Regex engine failed/);
  });

  it("is PARTIAL (never TRANSLATED or NO_SLANG_FOUND) even when the working engine finds nothing", () => {
    const engines: RecognitionEngines = { dfa: () => { throw new Error("x"); }, regex: real.regex };
    expect(translator.translate("nothing here", { engines }).status).toBe("PARTIAL");
  });

  it("FAILED when both engines fail, with the text unchanged", () => {
    const engines: RecognitionEngines = { dfa: () => { throw new Error("a"); }, regex: () => { throw new Error("b"); } };
    const r = translator.translate("No cap, bro!", { engines });
    expect(r.status).toBe("FAILED");
    expect(r.translatedText).toBe("No cap, bro!");
    expect(r.matches).toEqual([]);
    expect(r.warnings.join(" ")).toMatch(/Both recognition engines failed/);
  });

  it("reports engine disagreement instead of hiding it", () => {
    const engines: RecognitionEngines = {
      dfa: real.dfa,
      regex: (input) => {
        const result = real.regex(input);
        return { ...result, rawMatches: result.rawMatches.filter((m) => m.normalizedPattern !== "fire") };
      },
    };
    const r = translator.translate("fire and bro", { engines });
    expect(r.status).toBe("TRANSLATED");
    expect(r.matches.find((m) => m.matchedText === "fire")!.recognitionSource).toBe("DFA_ONLY");
    expect(r.agreement).toEqual({ both: 1, dfaOnly: 1, regexOnly: 0 });
    expect(r.warnings.join(" ")).toMatch(/Only the DFA recognised "fire"/);
  });

  it("handles a missing dictionary entry: text kept, warning, no crash", () => {
    const broken = sampleDictionary();
    (broken.byId as Map<string, unknown>).delete("bro");
    const r = createTranslator(broken).translate("No cap, bro!");
    expect(r.translatedText).toBe("No lie, bro!");
    const bro = r.matches.find((m) => m.matchedText === "bro")!;
    expect(bro).toMatchObject({ replacementText: null, unresolvedEntryIds: ["bro"] });
    expect(r.warnings.join(" ")).toMatch(/"bro" refers to dictionary entry "bro", which does not exist/);
    expect(r.status).toBe("TRANSLATED");
  });

  it("does not claim a translation when every match is left unchanged", () => {
    const r = t("That is a slur.");
    expect(r.status).toBe("NO_SLANG_FOUND");
    expect(r.translatedText).toBe("That is a slur.");
    expect(r.matches[0]!.unchangedReason).toBe("offensive term");
  });

  it("handles very long input without error", () => {
    const text = "No cap, bro! ".repeat(800); // about 10,000 characters
    const r = t(text);
    expect(r.status).toBe("TRANSLATED");
    expect(r.matches).toHaveLength(1600);
    expect(r.translatedText.startsWith("No lie, friend! No lie, friend!")).toBe(true);
    expect(r.translatedText.length).toBe("No lie, friend! ".length * 800);
  });

  it("handles special characters and emoji safely", () => {
    const r = t("😀 No cap!! <b>bro</b> \"fire\" (rizz) 🔥");
    expect(r.translatedText).toBe("😀 No lie!! <b>friend</b> \"amazing\" (charm) 🔥");
  });

  it("builds its engines once per translator, not per sentence", () => {
    let dfaCalls = 0;
    const counting: RecognitionEngines = { dfa: (i) => (dfaCalls++, real.dfa(i)), regex: real.regex };
    const own = createTranslator(dictionary, { engines: counting });
    for (let i = 0; i < 5; i++) own.translate("bro");
    expect(dfaCalls).toBe(5);
  });
});
