import { describe, expect, it } from "vitest";
import { resolveTranslationOverlaps } from "./overlapResolver";
import { resolveMeaning } from "./meaningResolver";
import { transformSentence } from "./sentenceTransformer";
import { validateTranslation } from "./translationValidator";
import { createTranslator } from "../services/translationService";
import type { ReconciledMatch, ResolvedSlangMatch } from "../types";
import { makeDictionary, sampleDictionary } from "../../test/translationFixtures";

const dictionary = sampleDictionary();

function match(pattern: string, start: number, end: number, ids: string[], first = 0, last = 0, source: ReconciledMatch["recognitionSource"] = "BOTH", text = pattern): ReconciledMatch {
  return { matchId: `${start}:${end}:${pattern}`, normalizedPattern: pattern, matchedText: text, dictionaryEntryIds: ids, startTokenIndex: first, endTokenIndex: last, originalStart: start, originalEnd: end, recognitionSource: source };
}

describe("overlap resolution (translation layer)", () => {
  const main = match("main", 0, 4, ["main"]);
  const mainCharacter = match("main character", 0, 14, ["main-character"], 0, 1);
  const mainCharacterEnergy = match("main character energy", 0, 21, ["main-character-energy"], 0, 2);

  it("prefers the longest expression when shorter ones are contained in it", () => {
    const r = resolveTranslationOverlaps([main, mainCharacter, mainCharacterEnergy]);
    expect(r.selected.map((m) => m.normalizedPattern)).toEqual(["main character energy"]);
    expect(r.suppressed.map((s) => [s.match.normalizedPattern, s.reason, s.winnerMatchId])).toEqual([
      ["main character", "contained", mainCharacterEnergy.matchId],
      ["main", "contained", mainCharacterEnergy.matchId],
    ]);
  });

  it("keeps independent matches, including ones next to each other", () => {
    const a = match("no cap", 0, 6, ["no-cap"], 0, 1);
    const b = match("bro", 8, 11, ["bro"], 2, 2);
    const c = match("fire", 11, 15, ["fire"], 3, 3);
    expect(resolveTranslationOverlaps([c, a, b]).selected.map((m) => m.normalizedPattern)).toEqual(["no cap", "bro", "fire"]);
  });

  it("picks one of two partly overlapping matches (the longer) and reports the other", () => {
    const left = match("ab cd", 0, 5, ["x"], 0, 1);
    const right = match("cd ef gh", 3, 11, ["y"], 1, 3);
    const r = resolveTranslationOverlaps([left, right]);
    expect(r.selected.map((m) => m.normalizedPattern)).toEqual(["cd ef gh"]);
    expect(r.suppressed[0]).toMatchObject({ reason: "overlaps", winnerMatchId: right.matchId });
  });

  it("breaks ties deterministically: earlier start, then confirmed by both engines", () => {
    const early = match("ab cd", 0, 5, ["x"], 0, 1, "REGEX_ONLY");
    const late = match("cd ef", 3, 8, ["y"], 1, 2, "BOTH");
    expect(resolveTranslationOverlaps([late, early]).selected[0]!.normalizedPattern).toBe("ab cd");
    const a = match("p q", 0, 3, ["x"], 0, 1, "DFA_ONLY");
    const b = match("p q", 0, 3, ["y"], 0, 1, "BOTH");
    expect(resolveTranslationOverlaps([a, b]).selected[0]!.recognitionSource).toBe("BOTH");
  });

  it("supports a leftmost-longest policy", () => {
    const left = match("ab cd", 0, 5, ["x"], 0, 1);
    const right = match("cd ef gh", 3, 11, ["y"], 1, 3);
    expect(resolveTranslationOverlaps([left, right], "leftmost-longest").selected.map((m) => m.normalizedPattern)).toEqual(["ab cd"]);
  });

  it("is order independent, handles empty input and does not modify its argument", () => {
    const input = [mainCharacterEnergy, main, mainCharacter];
    const snapshot = JSON.stringify(input);
    const forward = resolveTranslationOverlaps(input);
    const backward = resolveTranslationOverlaps([...input].reverse());
    expect(forward.selected).toEqual(backward.selected);
    expect(JSON.stringify(input)).toBe(snapshot);
    expect(resolveTranslationOverlaps([])).toEqual({ selected: [], suppressed: [] });
  });

  it("never returns overlapping selections (randomised)", () => {
    let seed = 7;
    const rand = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    for (let round = 0; round < 200; round++) {
      const matches = Array.from({ length: 12 }, (_, i) => {
        const start = Math.floor(rand() * 40);
        const len = 1 + Math.floor(rand() * 8);
        return match(`p${i}`, start, start + len, ["x"], start, start + Math.max(0, len - 1));
      });
      const { selected, suppressed } = resolveTranslationOverlaps(matches);
      for (let i = 1; i < selected.length; i++) expect(selected[i]!.originalStart).toBeGreaterThanOrEqual(selected[i - 1]!.originalEnd);
      expect(selected.length + suppressed.length).toBe(matches.length);
    }
  });
});

describe("meaning resolution", () => {
  it("uses the dictionary's own meaning for the replacement", () => {
    const r = resolveMeaning(match("rizz", 0, 4, ["rizz"]), dictionary, "rizz");
    expect(r.match.replacementText).toBe("charm");
    expect(r.match.selectedMeaning.meaning).toBe("Charm; the ability to attract a romantic interest.");
    expect(r.match.primaryEntryId).toBe("rizz");
    expect(r.match.category).toBe("gen-z");
    expect(r.warnings).toEqual([]);
  });

  it("flags several senses as ambiguous, uses the primary one and keeps the alternatives", () => {
    const r = resolveMeaning(match("rizz", 0, 4, ["rizz"]), dictionary, "rizz").match;
    expect(r.isAmbiguous).toBe(true);
    expect(r.meanings.map((m) => [m.meaning, m.context ?? null, m.isPrimary])).toEqual([
      ["Charm; the ability to attract a romantic interest.", null, true],
      ["To flirt successfully.", "dating", false],
    ]);
    expect(r.selectedMeaning.isPrimary).toBe(true);
  });

  it("is not ambiguous when there is one meaning", () => {
    const r = resolveMeaning(match("fire", 0, 4, ["fire"]), dictionary, "fire").match;
    expect(r.isAmbiguous).toBe(false);
    expect(r.meanings).toHaveLength(1);
  });

  it("when several entries share an expression, prefers the entry whose own term it is, and flags ambiguity", () => {
    const r = resolveMeaning(match("op", 0, 2, ["op", "overpowered"]), dictionary, "op").match;
    expect(r.primaryEntryId).toBe("op"); // term "op" matches the pattern; "overpowered" only has it as an alternative spelling
    expect(r.isAmbiguous).toBe(true);
    expect(r.meanings.map((m) => m.entryId)).toEqual(["op", "overpowered"]);
    expect(r.replacementText).toBe("original poster");
  });

  it("falls back to popularity, then to the entry id, when no entry owns the term", () => {
    const d = makeDictionary([
      { id: "b-entry", term: "alpha", meaning: "Second.", popularity: "niche", alt: ["zz"] },
      { id: "a-entry", term: "beta", meaning: "First.", popularity: "very-common", alt: ["zz"] },
      { id: "c-entry", term: "gamma", meaning: "Third.", alt: ["zz"] },
      { id: "d-entry", term: "delta", meaning: "Fourth.", alt: ["zz"] },
    ]);
    expect(resolveMeaning(match("zz", 0, 2, ["b-entry", "a-entry", "c-entry"]), d, "zz").match.primaryEntryId).toBe("a-entry");
    expect(resolveMeaning(match("zz", 0, 2, ["d-entry", "c-entry"]), d, "zz").match.primaryEntryId).toBe("c-entry");
  });

  it("handles a missing dictionary entry: no crash, no invented meaning, original text kept, warning and reference recorded", () => {
    const r = resolveMeaning(match("gone", 0, 4, ["gone-id"], 0, 0, "BOTH", "Gone"), dictionary, "Gone");
    expect(r.match.replacementText).toBeNull();
    expect(r.match.unchangedReason).toBe("dictionary entry not found");
    expect(r.match.unresolvedEntryIds).toEqual(["gone-id"]);
    expect(r.match.meanings).toEqual([]);
    expect(r.match.category).toBeNull();
    expect(r.warnings[0]).toMatch(/gone-id.*does not exist/);
  });

  it("uses the entries that exist when only some ids are missing", () => {
    const r = resolveMeaning(match("op", 0, 2, ["op", "missing"]), dictionary, "op");
    expect(r.match.replacementText).toBe("original poster");
    expect(r.match.unresolvedEntryIds).toEqual(["missing"]);
    expect(r.warnings).toHaveLength(1);
  });

  it("leaves a span unchanged when the meaning is unusable", () => {
    const d = makeDictionary([{ id: "blank", term: "blank", meaning: "(only a note)" }]);
    const r = resolveMeaning(match("blank", 0, 5, ["blank"]), d, "blank");
    expect(r.match.replacementText).toBeNull();
    expect(r.match.unchangedReason).toBe("no usable meaning");
    expect(r.warnings[0]).toMatch(/no usable meaning/);
  });

  it("does not substitute offensive entries", () => {
    const r = resolveMeaning(match("slur", 0, 4, ["slur"]), dictionary, "slur");
    expect(r.match.replacementText).toBeNull();
    expect(r.match.unchangedReason).toBe("offensive term");
    expect(r.warnings[0]).toMatch(/offensive/);
  });

  it("replaces an interjection only when it stands alone", () => {
    expect(resolveMeaning(match("same", 0, 4, ["same"]), dictionary, "Same!").match.replacementText).toBe("I relate");
    const inside = resolveMeaning(match("same", 11, 15, ["same"]), dictionary, "I have the same shirt").match;
    expect(inside.replacementText).toBeNull();
    expect(inside.unchangedReason).toBe("interjection used inside a clause");
  });

  it("applies the capitalisation of the original span", () => {
    expect(resolveMeaning(match("rizz", 0, 4, ["rizz"], 0, 0, "BOTH", "Rizz"), dictionary, "Rizz").match.replacementText).toBe("Charm");
    expect(resolveMeaning(match("rizz", 0, 4, ["rizz"], 0, 0, "BOTH", "RIZZ"), dictionary, "RIZZ").match.replacementText).toBe("CHARM");
  });
});

function resolved(text: string, ...spans: Array<[string, number, number, string | null]>): { matches: ResolvedSlangMatch[]; text: string } {
  const matches = spans.map(([pattern, start, end, replacement]) => ({
    ...resolveMeaning(match(pattern, start, end, [pattern], 0, 0, "BOTH", text.slice(start, end)), makeDictionary([{ id: pattern, term: pattern, meaning: "x" }])).match,
    replacementText: replacement,
  }));
  return { matches, text };
}

describe("sentence transformation", () => {
  it("rewrites only the selected spans and keeps everything else", () => {
    const { matches, text } = resolved("No cap, bro! Fire.", ["no cap", 0, 6, "No lie"], ["bro", 8, 11, "friend"]);
    const t = transformSentence(text, matches);
    expect(t.translatedText).toBe("No lie, friend! Fire.");
    expect(t.replaced).toBe(2);
    expect(t.matches[0]).toMatchObject({ translatedStart: 0, translatedEnd: 6 });
    expect(t.matches[1]).toMatchObject({ translatedStart: 8, translatedEnd: 14 });
  });

  it("leaves unchanged spans alone and gives them no translated position", () => {
    const { matches, text } = resolved("keep bro", ["bro", 5, 8, null]);
    const t = transformSentence(text, matches);
    expect(t.translatedText).toBe("keep bro");
    expect(t.replaced).toBe(0);
    expect(t.matches[0]!.translatedStart).toBeUndefined();
  });

  it("works when the replacement is longer or shorter, at the start and the end", () => {
    const { matches, text } = resolved("bro bro", ["bro", 0, 3, "a good friend of mine"], ["bro", 4, 7, "pal"]);
    const t = transformSentence(text, matches);
    expect(t.translatedText).toBe("a good friend of mine pal");
    expect(t.matches[1]).toMatchObject({ translatedStart: 22, translatedEnd: 25 });
  });

  it("does not modify its inputs", () => {
    const { matches, text } = resolved("bro", ["bro", 0, 3, "pal"]);
    const before = JSON.stringify(matches);
    transformSentence(text, matches);
    expect(JSON.stringify(matches)).toBe(before);
    expect(text).toBe("bro");
  });
});

describe("translation validation", () => {
  const translator = createTranslator(dictionary);
  const good = () => translator.translate("No cap, bro! That outfit is fire.");

  it("accepts a real result", () => {
    const r = good();
    expect(validateTranslation(r, "No cap, bro! That outfit is fire.")).toEqual({ valid: true, problems: [] });
  });

  it("detects a changed original, a wrong slice, overlap, a wrong translated text, wrong positions and wrong counts", () => {
    const input = "No cap, bro! That outfit is fire.";
    const check = (mutate: (r: ReturnType<typeof good>) => void, name: string) => {
      const r = good();
      mutate(r);
      const report = validateTranslation(r, input);
      expect(report.valid, name).toBe(false);
      expect(report.problems.length, name).toBeGreaterThan(0);
    };
    check((r) => { r.originalText = "changed"; }, "original");
    check((r) => { r.matches[0]!.matchedText = "xx"; }, "slice");
    check((r) => { r.matches[1]!.originalStart = r.matches[0]!.originalStart; }, "overlap");
    check((r) => { r.matches[0]!.originalEnd = 9999; }, "range");
    check((r) => { r.translatedText += "!"; }, "translated");
    check((r) => { r.matches[0]!.translatedStart = 3; }, "position");
    check((r) => { r.totalSlangOccurrences += 1; }, "count");
    check((r) => { r.processingSummary.replacedMatches = 0; }, "replaced");
    check((r) => { r.matches[0]!.replacementText = ""; }, "empty replacement");
    check((r) => { r.matches[0]!.dictionaryEntryIds = []; }, "ids");
  });

  it("never throws on garbage", () => {
    const r = good();
    (r as unknown as { matches: unknown }).matches = [{ originalStart: "x" }, null];
    expect(() => validateTranslation(r, "x")).not.toThrow();
    expect(validateTranslation(r, "x").valid).toBe(false);
  });
});
