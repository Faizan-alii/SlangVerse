import { describe, expect, it } from "vitest";
import { createTranslator, validateTranslation } from "../index";
import { getSlangDFA, recognizeSlang } from "../../automata/dfa";
import { getRegexEngine, recognizeSlangRegex } from "../../regex";
import { preprocessText } from "../../preprocessing";
import { createDictionary } from "../../services/slang/slangRepository";
import { DEFAULT_QUERY, queryDictionary } from "../../services/slang/slangFilters";
import { realFiles, realVerification } from "../../test/fixtures";

// Everything here runs against the REAL Phase 02 dictionary, Phase 03 preprocessing, Phase 04 DFA and Phase 05 Regex.
const dictionary = createDictionary(realFiles, realVerification);
const translator = createTranslator(dictionary);
const t = (text: string) => translator.translate(text);

describe("real dictionary: the brief's examples", () => {
  it("A: No cap, bro! That outfit is fire.", () => {
    const r = t("No cap, bro! That outfit is fire.");
    expect(r.status).toBe("TRANSLATED");
    expect(r.matches.map((m) => [m.matchedText, m.primaryEntryId, m.recognitionSource])).toEqual([
      ["No cap", "no-cap", "BOTH"],
      ["bro", "bro", "BOTH"],
      ["fire", "fire", "BOTH"],
    ]);
    // Replacement text comes from the dictionary's own meanings.
    expect(r.translatedText).toBe("No lie, casual word for a friend or any person! That outfit is amazing.");
    expect(r.matches.map((m) => m.selectedMeaning.meaning)).toEqual([dictionary.byId.get("no-cap")!.meaning, dictionary.byId.get("bro")!.meaning, dictionary.byId.get("fire")!.meaning]);
  });

  it("B: no slang", () => {
    const r = t("I am studying computer science today.");
    expect(r.status).toBe("NO_SLANG_FOUND");
    expect(r.translatedText).toBe("I am studying computer science today.");
    expect(r.matches).toEqual([]);
  });

  it("C: repeated slang", () => {
    const r = t("Bro, bro, that was fire!");
    expect(r.matches.map((m) => [m.matchedText, m.originalStart, m.originalEnd])).toEqual([["Bro", 0, 3], ["bro", 5, 8], ["fire", 19, 23]]);
    expect(r.translatedText).toBe("Casual word for a friend or any person, casual word for a friend or any person, that was amazing!");
  });

  it("D: multi-word slang", () => {
    const r = t("No cap, he let him cook.");
    expect(r.translatedText).toBe("No lie, he let someone continue.");
  });

  it("E: overlapping slang", () => {
    const r = t("Main Character Energy");
    expect(r.matches.map((m) => m.normalizedPattern)).toEqual(["main character energy"]);
    expect(r.suppressedMatches.map((s) => s.match.normalizedPattern).sort()).toEqual(["main", "main character"]);
    expect(r.processingSummary.dfaMatches).toBe(3);
    expect(r.processingSummary.regexMatches).toBe(3);
    expect(r.translatedText).toBe("Confidence that makes you feel like the lead in your own story");
  });

  it("F: a sentence that begins with an interjection-entry word is left alone when the word is part of a clause", () => {
    const r = t("This expression is not in our dictionary.");
    expect(r.status).toBe("NO_SLANG_FOUND");
    expect(r.translatedText).toBe("This expression is not in our dictionary.");
    expect(r.matches[0]).toMatchObject({ matchedText: "This", unchangedReason: "interjection used inside a clause" });
  });

  it("G: punctuation", () => {
    expect(t("BRO!!! No Cap??? That's fire!!!").translatedText).toBe("Casual word for a friend or any person!!! No lie??? That's amazing!!!");
  });

  it("H: mixed sentence", () => {
    expect(t("I think this movie is mid, but the ending was fire.").translatedText).toBe("I think this movie is average, but the ending was amazing.");
  });

  it("I: ambiguous meaning (rizz has two senses)", () => {
    const r = t("She has too much rizz.");
    expect(r.translatedText).toBe("She has too much charm.");
    expect(r.matches[0]!.isAmbiguous).toBe(true);
    expect(r.matches[0]!.meanings).toHaveLength(dictionary.byId.get("rizz")!.senses.length);
  });

  it("further real cases: delulu, capitalisation, a standing-alone interjection", () => {
    expect(t("Stop being delulu.").translatedText).toBe("Stop being delusional.");
    expect(t("RIZZ").translatedText).toBe("CHARM");
    expect(t("Bet.").translatedText).toBe("Okay.");
    expect(t("I have the same shirt").translatedText).toBe("I have the same shirt");
  });
});

describe("real dictionary: every example sentence", () => {
  const sentences = dictionary.entries.flatMap((e) => e.examples);

  it("translates every dictionary example sentence without error, with a valid result", () => {
    expect(sentences.length).toBeGreaterThan(500);
    const statuses: Record<string, number> = {};
    for (const sentence of sentences) {
      const r = t(sentence);
      statuses[r.status] = (statuses[r.status] ?? 0) + 1;
      expect(["TRANSLATED", "NO_SLANG_FOUND"], sentence).toContain(r.status);
      expect(r.originalText).toBe(sentence);
      expect(validateTranslation(r, sentence), sentence).toEqual({ valid: true, problems: [] });
    }
    expect(statuses.TRANSLATED).toBeGreaterThan(300);
  });

  it("the two engines agree on every occurrence in every example sentence", () => {
    let both = 0;
    for (const sentence of sentences) {
      const r = t(sentence);
      expect(r.agreement.dfaOnly, sentence).toBe(0);
      expect(r.agreement.regexOnly, sentence).toBe(0);
      both += r.agreement.both;
    }
    expect(both).toBeGreaterThan(500);
  });

  it("only ever inserts text taken from the dictionary's own meanings", () => {
    for (const sentence of sentences.slice(0, 600)) {
      const r = t(sentence);
      for (const m of r.matches) {
        if (m.replacementText === null) continue;
        const entry = dictionary.byId.get(m.primaryEntryId)!;
        const gloss = entry.meaning.toLowerCase().replace(/\s*\([^)]*\)/g, "").replace(/[‘’“”'"]/g, "");
        const replacement = m.replacementText.toLowerCase().replace(/[‘’“”'"]/g, "");
        expect(gloss.includes(replacement), `${m.matchedText}: "${m.replacementText}" not in "${entry.meaning}"`).toBe(true);
      }
    }
  });

  it("never changes text outside the selected spans", () => {
    for (const sentence of sentences.slice(0, 600)) {
      const r = t(sentence);
      let cursor = 0;
      let rebuilt = "";
      for (const m of r.matches) {
        rebuilt += sentence.slice(cursor, m.originalStart) + (m.replacementText ?? m.matchedText);
        cursor = m.originalEnd;
      }
      expect(rebuilt + sentence.slice(cursor), sentence).toBe(r.translatedText);
    }
  });
});

describe("integration and regression", () => {
  it("reuses the cached engines: the same automaton and registry object serve every sentence", () => {
    const dfa = getSlangDFA(dictionary);
    const regex = getRegexEngine(dictionary);
    t("no cap");
    t("rizz");
    expect(getSlangDFA(dictionary)).toBe(dfa);
    expect(getRegexEngine(dictionary)).toBe(regex);
  });

  it("leaves the DFA and the Regex engine working on their own", () => {
    const dfa = recognizeSlang("No cap, bro!", getSlangDFA(dictionary)).execution;
    const rx = recognizeSlangRegex("No cap, bro!", getRegexEngine(dictionary)).execution;
    expect(dfa.matches.map((m) => m.matchedText)).toEqual(["No cap", "bro"]);
    expect(rx.matches.map((m) => m.matchedText)).toEqual(["No cap", "bro"]);
    expect(preprocessText("No cap").tokens).toEqual(["no", "cap"]);
  });

  it("keeps dictionary search working", () => {
    expect(queryDictionary(dictionary, { ...DEFAULT_QUERY, text: "rizz" }).items[0]!.term).toBe("rizz");
  });

  it("keeps the engines independent of each other and of the translation layer", () => {
    const importsOf = (files: Record<string, string>) => Object.values(files).flatMap((code) => [...code.matchAll(/from\s+["']([^"']+)["']/g)].map((m) => m[1]!));
    const dfa = importsOf(import.meta.glob(["/src/automata/**/*.ts", "!/src/automata/**/*.test.ts"], { query: "?raw", import: "default", eager: true }) as Record<string, string>);
    const regex = importsOf(import.meta.glob(["/src/regex/**/*.ts", "!/src/regex/**/*.test.ts"], { query: "?raw", import: "default", eager: true }) as Record<string, string>);
    const translation = importsOf(import.meta.glob(["/src/translation/**/*.ts", "!/src/translation/**/*.test.ts"], { query: "?raw", import: "default", eager: true }) as Record<string, string>);
    expect(dfa.filter((i) => /regex|translation/i.test(i))).toEqual([]);
    expect(regex.filter((i) => /automata|dfa|translation/i.test(i))).toEqual([]);
    // The translation layer is the only place that uses both engines.
    expect(translation.some((i) => /automata\/dfa/.test(i))).toBe(true);
    expect(translation.some((i) => /regex/.test(i))).toBe(true);
  });

  it("contains no AI calls, network access or hard-coded meanings", () => {
    const files = import.meta.glob(["/src/translation/**/*.ts", "!/src/translation/**/*.test.ts"], { query: "?raw", import: "default", eager: true }) as Record<string, string>;
    // Comments may quote examples, so only code is scanned.
    const code = Object.values(files).join("\n").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
    expect(code).not.toMatch(/fetch\(|XMLHttpRequest|anthropic|openai|gemini/i);
    expect(code).not.toMatch(/"no lie"|"charm"|"amazing"/i);
  });
});
