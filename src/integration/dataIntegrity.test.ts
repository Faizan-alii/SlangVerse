import { describe, expect, it } from "vitest";
import { createDictionary } from "../services/slang/slangRepository";
import { CATEGORY_IDS } from "../data/slang/slang.categories";
import { realFiles, realVerification } from "../test/fixtures";
import { getSlangDFA, validateSlangDFA, executeSlangDFA } from "../automata/dfa";
import { getRegexEngine, validateRegexRegistry, executeSlangRegex } from "../regex";
import { createTranslator } from "../translation";
import { buildExpressionModels, validateModel } from "../automata/visualizer";
import { getQuestionBank, validateBank } from "../quiz";
import { normalizeDictionaryTerm, preprocessText } from "../preprocessing";
import { POPULAR_SLANG_IDS } from "../pages/Home/PopularSlangSection";
import { VISUALIZER_EXPRESSION_IDS } from "../components/dfa-visualizer/DfaVisualizer";

// Cross-phase data integrity on the REAL dictionary: every phase must agree with the dictionary it is built from.
const dictionary = createDictionary(realFiles, realVerification);
const entries = dictionary.entries;

describe("dictionary (Phase 02)", () => {
  it("has unique ids and unique normalised terms", () => {
    expect(new Set(entries.map((e) => e.id)).size).toBe(entries.length);
    expect(new Set(entries.map((e) => e.normalizedTerm)).size).toBe(entries.length);
    for (const e of entries) expect(e.id, e.term).toMatch(/^[\p{L}\p{N}][\p{L}\p{N}-]*$/u);
  });

  it("every entry has a term, a meaning, a valid category and consistent senses", () => {
    for (const e of entries) {
      expect(e.term.trim(), e.id).not.toBe("");
      expect(e.meaning.trim(), e.id).not.toBe("");
      expect(CATEGORY_IDS.has(e.category), `${e.id} category ${e.category}`).toBe(true);
      expect(e.categories).toContain(e.category);
      expect(e.senses[0]?.meaning, e.id).toBe(e.meaning);
      expect(e.examples.every((x) => typeof x === "string" && x.trim() !== ""), e.id).toBe(true);
      expect(normalizeDictionaryTerm(e.term).length > 0 || e.partOfSpeech === "emoji", `${e.id} has no word token`).toBe(true);
    }
  });

  it("an alternative spelling or abbreviation that is another entry's own term is resolved in favour of that entry", () => {
    // e.g. "overpowered" lists the abbreviation "OP", which is also the entry "op". Both entries are kept, and the
    // translator picks the entry whose own term the text is (see meaningResolver).
    const terms = new Map(entries.map((e) => [normalizeDictionaryTerm(e.term).join(" "), e.id]));
    const translator = createTranslator(dictionary);
    const shared: string[] = [];
    for (const e of entries) {
      for (const alt of [...e.alternativeSpellings, ...e.abbreviations]) {
        const owner = terms.get(normalizeDictionaryTerm(alt).join(" "));
        if (!owner || owner === e.id) continue;
        shared.push(`${e.id}:${alt}`);
        const chosen = translator.translate(alt).matches[0]?.primaryEntryId;
        expect(chosen, `"${alt}" is the term of ${owner} but resolved to ${chosen}`).toBe(owner);
      }
    }
    expect(shared.length).toBeLessThan(10); // a handful of deliberate cases, not a data-entry slip
  });

  it("offensive entries carry no example sentences (a Phase 02 rule)", () => {
    for (const e of entries.filter((x) => x.offensiveness === "offensive")) expect(e.examples, e.id).toEqual([]);
  });

  it("everything the interface refers to by id exists in the dictionary", () => {
    for (const id of POPULAR_SLANG_IDS) expect(dictionary.byId.has(id), `home: ${id}`).toBe(true);
    for (const id of VISUALIZER_EXPRESSION_IDS) expect(dictionary.byId.has(id), `visualizer: ${id}`).toBe(true);
  });
});

describe("DFA (Phase 04)", () => {
  const dfa = getSlangDFA(dictionary);

  it("passes its own formal validation against the dictionary", () => {
    const report = validateSlangDFA(dfa, { entries, denseLimit: 8_000_000 });
    expect(report.errors).toEqual([]);
    expect(report.valid).toBe(true);
  });

  it("recognises every entry's own term and alternative spellings", () => {
    const missing: string[] = [];
    for (const e of entries) {
      for (const text of [e.term, ...e.alternativeSpellings, ...e.abbreviations]) {
        if (normalizeDictionaryTerm(text).length === 0) continue;
        const run = executeSlangDFA(preprocessText(text), dfa, { matchPolicy: "all", trace: false });
        if (!run.matches.some((m) => m.entryIds.includes(e.id))) missing.push(`${e.id} ← "${text}"`);
      }
    }
    expect(missing).toEqual([]);
  });
});

describe("Regex (Phase 05)", () => {
  const regex = getRegexEngine(dictionary);

  it("compiles every pattern and passes its registry validation", () => {
    expect(regex.registry.invalidPatterns).toBe(0);
    expect(regex.report.compileFailures).toEqual([]);
    const report = validateRegexRegistry(regex, { entries });
    expect(report.issues).toEqual([]);
    expect(report.valid).toBe(true);
  });

  it("matches only whole words: 'bet' is found in 'bet', never in 'better' or 'alphabet'", () => {
    const hit = (text: string) => executeSlangRegex(preprocessText(text), regex, { overlapPolicy: "all" }).rawMatches.some((m) => m.normalizedPattern === "bet");
    expect(hit("bet")).toBe(true);
    expect(hit("BET!")).toBe(true);
    expect(hit("better")).toBe(false);
    expect(hit("alphabet")).toBe(false);
  });
});

describe("the DFA and the Regex engine agree (Phase 06 integration)", () => {
  const dfa = getSlangDFA(dictionary);
  const regex = getRegexEngine(dictionary);
  const translator = createTranslator(dictionary);

  it("find the same occurrences in every dictionary example sentence", () => {
    let compared = 0;
    for (const sentence of entries.flatMap((e) => e.examples)) {
      const pre = preprocessText(sentence);
      const a = executeSlangDFA(pre, dfa, { matchPolicy: "all", trace: false }).matches.map((m) => `${m.startTokenIndex}-${m.endTokenIndex}:${[...m.entryIds].sort().join("+")}`).sort();
      const b = executeSlangRegex(pre, regex, { overlapPolicy: "all" }).rawMatches.map((m) => `${m.startTokenIndex}-${m.endTokenIndex}:${[...m.dictionaryEntryIds].sort().join("+")}`).sort();
      expect(a, sentence).toEqual(b);
      compared += a.length;
    }
    expect(compared).toBeGreaterThan(1000);
  });

  it("translating an entry's own term finds that entry, with the original text positions intact", () => {
    const wrong: string[] = [];
    for (const e of entries.filter((x) => normalizeDictionaryTerm(x.term).length > 0)) {
      const r = translator.translate(e.term);
      expect(r.originalText).toBe(e.term);
      const match = r.matches.find((m) => m.dictionaryEntryIds.includes(e.id));
      if (!match) wrong.push(e.id);
      else expect(e.term.slice(match.originalStart, match.originalEnd).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "")).toBe(e.term.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ""));
    }
    expect(wrong).toEqual([]);
  });

  it("every translation of an example sentence reconstructs from the original outside the replaced spans", () => {
    for (const sentence of entries.flatMap((e) => e.examples)) {
      const r = translator.translate(sentence);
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

describe("DFA visualizer (Phase 07)", () => {
  it("every automaton for every supported expression is a valid, complete DFA", () => {
    let models = 0;
    for (const id of VISUALIZER_EXPRESSION_IDS) {
      const e = dictionary.byId.get(id)!;
      const set = buildExpressionModels({ id, term: e.term, meaning: e.meaning });
      for (const model of [set.scanner, set.exactToken, set.exactCharacter]) {
        if (!model) continue;
        expect(validateModel(model).issues, model.id).toEqual([]);
        models++;
      }
    }
    expect(models).toBe(18);
  });
});

describe("quiz (Phase 08)", () => {
  const bank = getQuestionBank(dictionary);

  it("refers only to dictionary entries that exist, passes validation, and never quizzes an offensive entry", () => {
    const report = validateBank(bank, new Set(entries.map((e) => e.id)));
    expect(report.invalid).toEqual([]);
    expect(report.duplicates).toEqual([]);
    for (const q of bank.questions) {
      const entry = dictionary.byId.get(q.slangId)!;
      expect(entry, q.id).toBeDefined();
      expect(["offensive", "vulgar"], q.id).not.toContain(entry.offensiveness);
      expect(q.category, q.id).toBe(entry.category);
    }
  });
});
