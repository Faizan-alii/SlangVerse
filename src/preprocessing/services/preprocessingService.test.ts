import { describe, expect, it } from "vitest";
import { preprocessText } from "./preprocessingService";
import { tokenizeText, normalizeToken, normalizeTokenValues, normalizeDictionaryTerm } from "../core/textTokenizer";
import { tokenPositionsAreConsistent } from "../core/positionMapper";
import { MAX_INPUT_LENGTH } from "../utils/preprocessingValidator";
import { createDictionary } from "../../services/slang/slangRepository";
import { normalizeText } from "../../services/slang/slangNormalizer";
import { realFiles } from "../../test/fixtures";

const tokens = (input: string) => preprocessText(input).tokens;

describe("preprocessText: the brief's example", () => {
  const input = "BROOO!! No Cap, THAT outfit is FIRE!!!";
  const result = preprocessText(input);

  it("preserves the original and produces the normalised form", () => {
    expect(result.originalText).toBe(input);
    expect(result.unicodeNormalizedText).toBe(input);
    expect(result.normalizedText).toBe("brooo no cap that outfit is fire");
    expect(result.tokens).toEqual(["brooo", "no", "cap", "that", "outfit", "is", "fire"]);
    expect(result.status).toBe("SUCCESS");
    expect(result.warnings).toEqual([]);
  });

  it("reports statistics", () => {
    expect(result.statistics).toEqual({
      originalCharacterCount: input.length,
      normalizedCharacterCount: "brooo no cap that outfit is fire".length,
      totalTokens: 7,
      uniqueTokens: 7,
      punctuationCount: 6, // "!!" (2) + "," (1) + "!!!" (3)
      whitespaceCount: 6,
      emojiCount: 0,
    });
  });

  it("keeps original capitalisation and punctuation available for highlighting", () => {
    const [, no, cap, , , , fire] = result.tokenDetails;
    expect(input.slice(no!.originalStart, cap!.originalEnd)).toBe("No Cap");
    expect(input.slice(fire!.originalStart, fire!.originalEnd)).toBe("FIRE");
  });
});

describe("preprocessText: edge cases from the specification", () => {
  it.each([
    ["Hello World", ["hello", "world"]],
    ["BRO RIZZ SUS", ["bro", "rizz", "sus"]],
    ["No     Cap", ["no", "cap"]],
    ["No cap, bro!", ["no", "cap", "bro"]],
    ["I'm not gonna lie.", ["i'm", "not", "gonna", "lie"]],
    ["Main Character Energy", ["main", "character", "energy"]],
    ["Bro bro bro", ["bro", "bro", "bro"]],
    ["That is fire 🔥", ["that", "is", "fire"]],
    ["!!!No???Cap,,,Bro!!!", ["no", "cap", "bro"]],
  ])("%j", (input, expected) => expect(tokens(input)).toEqual(expected));

  it("repeated words get different, correct positions", () => {
    const { tokenDetails } = preprocessText("Bro bro bro");
    expect(tokenDetails.map((t) => [t.originalStart, t.originalEnd])).toEqual([
      [0, 3],
      [4, 7],
      [8, 11],
    ]);
  });

  it("keeps Unicode letters and gives one normalised form for composed and decomposed text", () => {
    const composed = preprocessText("Café is amazing");
    const decomposed = preprocessText("Café is amazing");
    expect(composed.tokens).toEqual(["café", "is", "amazing"]);
    expect(decomposed.tokens).toEqual(composed.tokens);
    expect(decomposed.normalizedText).toBe(composed.normalizedText);
    expect(decomposed.originalText).toBe("Café is amazing"); // original untouched
    expect(decomposed.unicodeNormalizedText).toBe("Café is amazing");
  });

  it("warns, but keeps correct original positions, when the input was not in NFC form", () => {
    const input = "Café is amazing";
    const result = preprocessText(input);
    expect(result.warnings.join(" ")).toMatch(/NFC/);
    expect(tokenPositionsAreConsistent(input, result.tokenDetails)).toBe(true);
    expect(result.tokenDetails[1]?.originalStart).toBe(6);
  });

  it("handles a mix of punctuation, emoji and casing", () => {
    const input = "💀 I'm DEAD!!! 😭😭 no-cap (fr) fr";
    const result = preprocessText(input);
    expect(result.tokens).toEqual(["i'm", "dead", "no", "cap", "fr", "fr"]);
    expect(result.emojis.map((e) => e.value)).toEqual(["💀", "😭", "😭"]);
    expect(result.statistics.emojiCount).toBe(3);
  });
});

describe("emoji policy", () => {
  it("reports emoji separately with positions, never as tokens", () => {
    const input = "That is fire 🔥";
    const result = preprocessText(input);
    expect(result.tokens).toEqual(["that", "is", "fire"]);
    expect(result.emojis).toEqual([{ value: "🔥", originalStart: 13, originalEnd: 15, afterTokenIndex: 2 }]);
    expect(input.slice(13, 15)).toBe("🔥");
  });
  it("marks an emoji before the first token with afterTokenIndex -1", () => {
    expect(preprocessText("😭 no").emojis[0]?.afterTokenIndex).toBe(-1);
  });
  it("never splits or corrupts emoji sequences", () => {
    const input = "🇵🇰 👨‍👩‍👧 👍🏽 ❤️ 1️⃣ ok";
    const result = preprocessText(input);
    expect(result.emojis.map((e) => e.value)).toEqual(["🇵🇰", "👨‍👩‍👧", "👍🏽", "❤️", "1️⃣"]);
    expect(result.tokens).toEqual(["ok"]);
    expect(result.originalText).toBe(input);
  });
  it("lets emoji separate words without merging them", () => {
    expect(tokens("no🔥cap")).toEqual(["no", "cap"]);
  });
  it("warns when the text has only emoji", () => {
    const result = preprocessText("😭😭");
    expect(result.status).toBe("SUCCESS");
    expect(result.tokens).toEqual([]);
    expect(result.warnings.join(" ")).toMatch(/No word tokens/);
  });
});

describe("empty and invalid input", () => {
  it.each([[""], ["   "], ["\n\n"], ["\t  　"]])("%j → EMPTY_INPUT", (input) => {
    const result = preprocessText(input);
    expect(result.status).toBe("EMPTY_INPUT");
    expect(result.tokens).toEqual([]);
    expect(result.tokenDetails).toEqual([]);
    expect(result.normalizedText).toBe("");
    expect(result.originalText).toBe(input);
    expect(result.statistics.totalTokens).toBe(0);
    expect(result.statistics.whitespaceCount).toBe(input.length);
    expect(result.warnings.length).toBeGreaterThan(0);
  });

  it.each([[null], [undefined], [42], [{}], [["no", "cap"]], [true]])("non-string %j → INVALID_INPUT, no throw", (input) => {
    const result = preprocessText(input as unknown as string);
    expect(result.status).toBe("INVALID_INPUT");
    expect(result.tokens).toEqual([]);
    expect(result.warnings[0]).toMatch(/Expected text/);
  });

  it("rejects input over the length limit instead of truncating it", () => {
    const result = preprocessText("a".repeat(MAX_INPUT_LENGTH + 1));
    expect(result.status).toBe("INVALID_INPUT");
    expect(result.originalText).toBe("");
    expect(result.warnings[0]).toMatch(/limit/);
  });

  it("accepts input exactly at the limit", () => {
    expect(preprocessText("a".repeat(MAX_INPUT_LENGTH)).status).toBe("SUCCESS");
  });

  it("survives malformed text with invisible characters and broken surrogates", () => {
    const result = preprocessText("no​cap \uD83D bro\u0000");
    expect(result.status).toBe("SUCCESS");
    expect(result.tokens).toEqual(["no", "cap", "bro"]);
    expect(result.warnings.join(" ")).toMatch(/invisible or control/);
    expect(result.warnings.join(" ")).toMatch(/unpaired/);
  });
});

describe("optional repeated-character collapsing", () => {
  it("is off by default and leaves the normalised text alone", () => {
    const result = preprocessText("brooooo goooood");
    expect(result.normalizedText).toBe("brooooo goooood");
    expect(result.warnings).toEqual([]);
  });
  it("applies only when requested, keeps original positions, and says so", () => {
    const input = "brooooo goooood";
    const result = preprocessText(input, { collapseRepeats: true });
    expect(result.tokens).toEqual(["broo", "good"]);
    expect(result.normalizedText).toBe("broo good");
    expect(result.tokenDetails.map((t) => t.value)).toEqual(["brooooo", "goooood"]);
    expect(result.tokenDetails.map((t) => [t.normalizedStart, t.normalizedEnd])).toEqual([
      [0, 4],
      [5, 9],
    ]);
    expect(result.warnings.join(" ")).toMatch(/collapsing/);
  });
  it("respects a custom limit", () => {
    expect(preprocessText("sooo", { collapseRepeats: true, maxRepeat: 1 }).tokens).toEqual(["so"]);
  });
});

describe("pipeline guarantees", () => {
  it("is deterministic", () => {
    const input = "BROOO!! No Cap, 😭 Café\nTHAT outfit";
    expect(preprocessText(input)).toEqual(preprocessText(input));
  });
  it("does not change its input or share state between calls", () => {
    const input = "No Cap";
    const first = preprocessText(input);
    first.tokens.push("mutated");
    first.tokenDetails.length = 0;
    expect(preprocessText(input).tokens).toEqual(["no", "cap"]);
    expect(input).toBe("No Cap");
  });
  it("counts unique tokens case-insensitively", () => {
    const { statistics } = preprocessText("Bro BRO bro cap");
    expect(statistics.totalTokens).toBe(4);
    expect(statistics.uniqueTokens).toBe(2);
  });
  it("counts punctuation without counting apostrophes inside words", () => {
    expect(preprocessText("don't!!!").statistics.punctuationCount).toBe(3);
    expect(preprocessText("No cap, bro!").statistics.punctuationCount).toBe(2);
  });
  it("normalised text is stable: preprocessing it again changes nothing", () => {
    for (const input of ["BROOO!! No Cap, THAT outfit is FIRE!!!", "Café I'M", "a-b_c d"]) {
      const once = preprocessText(input).normalizedText;
      expect(preprocessText(once).normalizedText).toBe(once);
    }
  });
});

// ---------------------------------------------------------------------------------------------
// Randomised invariant test: many generated strings, fixed seed, so any failure is reproducible.
// ---------------------------------------------------------------------------------------------
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PIECES = [
  "no", "cap", "Bro", "RIZZ", "iykyk", "I'm", "don’t", "café", "café", "Привet", "你好", "2k", "w00t", "x_y",
  " ", "  ", "\n", "\t", " ", ",", "!", "?!", "...", "-", "/", "(", ")", "'", "''", "\"", "#", "@", "🔥", "😭", "👨‍👩‍👧", "🇵🇰", "1️⃣", "❤️",
  "​", "\u0000", "©", "brooooo",
];

function randomText(rand: () => number): string {
  const n = Math.floor(rand() * 14);
  let out = "";
  for (let i = 0; i < n; i++) out += PIECES[Math.floor(rand() * PIECES.length)]!;
  return out;
}

describe("invariants over 3,000 generated inputs", () => {
  const rand = mulberry32(20261109);
  const inputs = Array.from({ length: 3000 }, () => randomText(rand));

  it("original text is preserved and every token range contains exactly its value", () => {
    for (const input of inputs) {
      const result = preprocessText(input);
      expect(result.originalText).toBe(input);
      expect(tokenPositionsAreConsistent(input, result.tokenDetails)).toBe(true);
    }
  });

  it("token ranges are ordered and never overlap each other or any emoji", () => {
    for (const input of inputs) {
      const { tokenDetails, emojis } = preprocessText(input);
      const ranges = [...tokenDetails.map((t) => [t.originalStart, t.originalEnd]), ...emojis.map((e) => [e.originalStart, e.originalEnd])].sort((a, b) => a[0]! - b[0]!);
      for (let i = 1; i < ranges.length; i++) expect(ranges[i]![0]!).toBeGreaterThanOrEqual(ranges[i - 1]![1]!);
    }
  });

  it("normalised text is the tokens joined by one space, and normalised ranges match it", () => {
    for (const input of inputs) {
      const { normalizedText, tokenDetails, tokens } = preprocessText(input);
      expect(normalizedText).toBe(tokens.join(" "));
      for (const t of tokenDetails) {
        expect(normalizedText.slice(t.normalizedStart, t.normalizedEnd)).toBe(t.normalizedValue);
        expect(normalizeToken(t.value)).toBe(t.normalizedValue);
      }
    }
  });

  it("tokens are never empty and never contain whitespace", () => {
    for (const input of inputs) for (const token of preprocessText(input).tokens) expect(token).toMatch(/^\S+$/u);
  });

  it("every entry point agrees on the tokens, and the result is deterministic", () => {
    for (const input of inputs) {
      const result = preprocessText(input);
      expect(tokenizeText(input).map((t) => t.normalizedValue)).toEqual(result.tokens);
      expect(normalizeTokenValues(input)).toEqual(result.tokens);
      expect(preprocessText(input)).toEqual(result);
    }
  });

  it("is idempotent on its own normalised output", () => {
    for (const input of inputs) {
      const once = preprocessText(input).normalizedText;
      expect(preprocessText(once).normalizedText).toBe(once);
    }
  });
});

// ---------------------------------------------------------------------------------------------
// Compatibility with the real Phase 02 dictionary.
// ---------------------------------------------------------------------------------------------
describe("Phase 02 dictionary compatibility (real data)", () => {
  const dictionary = createDictionary(realFiles);
  const strings = dictionary.entries.flatMap((e) => [e.term, ...e.alternativeSpellings, ...e.synonyms, ...e.abbreviations]);

  it("every dictionary term produces a non-empty token sequence", () => {
    for (const entry of dictionary.entries) expect(normalizeDictionaryTerm(entry.term).length, entry.term).toBeGreaterThan(0);
  });

  it("a term typed inside a sentence yields exactly the dictionary's tokens, consecutively, at the right place", () => {
    for (const entry of dictionary.entries) {
      const expected = normalizeDictionaryTerm(entry.term);
      const sentence = `xx ${entry.term} yy`;
      const result = preprocessText(sentence);
      expect(result.tokens.slice(1, 1 + expected.length), entry.term).toEqual(expected);
      expect(result.tokens[0]).toBe("xx");
      expect(result.tokens.at(-1)).toBe("yy");
      expect(result.tokenDetails[1]?.originalStart, entry.term).toBeGreaterThanOrEqual(3);
      expect(tokenPositionsAreConsistent(sentence, result.tokenDetails), entry.term).toBe(true);
    }
  });

  it("is case-insensitive for dictionary terms (ASCII terms)", () => {
    for (const term of strings.filter((s) => /^[\x00-\x7F]+$/.test(s))) {
      expect(normalizeDictionaryTerm(term.toUpperCase()), term).toEqual(normalizeDictionaryTerm(term.toLowerCase()));
    }
  });

  it("agrees with the Phase 02 search normaliser for every ASCII string (it differs only by folding accents)", () => {
    for (const s of strings.filter((x) => /^[\x00-\x7F]+$/.test(x))) expect(normalizeDictionaryTerm(s).join(" "), s).toBe(normalizeText(s));
  });

  it("keeps multi-word terms as separate, ordered tokens", () => {
    const find = (term: string) => dictionary.entries.find((e) => e.term === term);
    expect(find("main character energy") && normalizeDictionaryTerm("main character energy")).toEqual(["main", "character", "energy"]);
    expect(find("touch grass") && normalizeDictionaryTerm("touch grass")).toEqual(["touch", "grass"]);
    expect(find("let him cook") && normalizeDictionaryTerm("let him cook")).toEqual(["let", "him", "cook"]);
  });
});
