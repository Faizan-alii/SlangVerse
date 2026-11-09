import { describe, expect, it } from "vitest";
import { normalizeDictionaryTerm, normalizeToken, normalizeTokenValues, tokenizeText } from "./textTokenizer";
import { getTokenSpan, tokenPositionsAreConsistent, utf16ToCodePointOffset, utf16ToGraphemeOffset } from "./positionMapper";

const values = (input: string) => tokenizeText(input).map((t) => t.normalizedValue);

describe("tokenizeText", () => {
  it.each([
    ["Hello World", ["hello", "world"]],
    ["BRO RIZZ SUS", ["bro", "rizz", "sus"]],
    ["No     Cap", ["no", "cap"]],
    ["No cap, bro!", ["no", "cap", "bro"]],
    ["I'm not gonna lie.", ["i'm", "not", "gonna", "lie"]],
    ["Main Character Energy", ["main", "character", "energy"]],
    ["Bro bro bro", ["bro", "bro", "bro"]],
    ["Café is amazing", ["café", "is", "amazing"]],
    ["That is fire 🔥", ["that", "is", "fire"]],
    ["!!!No???Cap,,,Bro!!!", ["no", "cap", "bro"]],
    ["That's fire!!!", ["that's", "fire"]],
    ["IYKYK...", ["iykyk"]],
    ["WTF?!", ["wtf"]],
    ["no\ncap", ["no", "cap"]],
    ["Bro, no cap! That outfit is fire.", ["bro", "no", "cap", "that", "outfit", "is", "fire"]],
    ["BROOO!! No Cap, THAT outfit is FIRE!!!", ["brooo", "no", "cap", "that", "outfit", "is", "fire"]],
  ])("%j", (input, expected) => expect(values(input)).toEqual(expected));

  it("keeps common words (no stop-word removal)", () => {
    expect(values("The a an is are you that this bro")).toEqual(["the", "a", "an", "is", "are", "you", "that", "this", "bro"]);
  });

  it("treats no-cap and no cap as the same token sequence but remembers the original form", () => {
    expect(values("no-cap")).toEqual(values("no cap"));
    const [first] = tokenizeText("no-cap");
    expect(first?.value).toBe("no");
  });

  it("keeps the typed spelling of creative spellings by default", () => {
    expect(values("brooooo heyyyy goooood lmaoooo yessss")).toEqual(["brooooo", "heyyyy", "goooood", "lmaoooo", "yessss"]);
  });

  it("writes curly apostrophes as ASCII in the normalised value only", () => {
    const [token] = tokenizeText("don’t");
    expect(token?.value).toBe("don’t");
    expect(token?.normalizedValue).toBe("don't");
  });

  it("gives composed and decomposed accents the same normalised value", () => {
    expect(values("café")).toEqual(values("café"));
  });

  it("never produces empty tokens or tokens containing spaces", () => {
    for (const t of tokenizeText("  a  --  b \n\n 'c' !!! ")) {
      expect(t.normalizedValue).not.toBe("");
      expect(t.normalizedValue).not.toMatch(/\s/);
    }
  });
});

describe("token positions", () => {
  it("maps tokens to exact original ranges (end-exclusive)", () => {
    const input = "Bro, No Cap! That is fire.";
    const ranges = tokenizeText(input).map((t) => [t.value, t.originalStart, t.originalEnd]);
    expect(ranges).toEqual([
      ["Bro", 0, 3],
      ["No", 5, 7],
      ["Cap", 8, 11],
      ["That", 13, 17],
      ["is", 18, 20],
      ["fire", 21, 25],
    ]);
  });

  it("gives repeated words different positions", () => {
    const input = "Bro bro BRO";
    const tokens = tokenizeText(input);
    expect(tokens.map((t) => t.originalStart)).toEqual([0, 4, 8]);
    expect(tokens.map((t) => t.tokenIndex)).toEqual([0, 1, 2]);
    expect(tokens.map((t) => input.slice(t.originalStart, t.originalEnd))).toEqual(["Bro", "bro", "BRO"]);
  });

  it("keeps positions correct when punctuation, emoji and extra spaces precede a token", () => {
    const input = "🔥🔥  !!!No???Cap,,, 😭 Bro";
    const tokens = tokenizeText(input);
    expect(tokenPositionsAreConsistent(input, tokens)).toBe(true);
    expect(tokens.map((t) => t.value)).toEqual(["No", "Cap", "Bro"]);
  });

  it("computes normalised positions in the single-space-joined text", () => {
    const tokens = tokenizeText("  NO    CAP  ");
    const normalizedText = tokens.map((t) => t.normalizedValue).join(" ");
    expect(normalizedText).toBe("no cap");
    expect(tokens.map((t) => [t.normalizedStart, t.normalizedEnd])).toEqual([
      [0, 2],
      [3, 6],
    ]);
  });

  it("does not use indexOf: a word inside another word is never matched by mistake", () => {
    const input = "scap cap";
    const [, second] = tokenizeText(input);
    expect(second?.originalStart).toBe(5);
  });

  it("returns the span of consecutive tokens for highlighting multi-word slang", () => {
    const originalText = "Bro, No Cap! That is fire.";
    const tokenDetails = tokenizeText(originalText);
    expect(getTokenSpan({ originalText, tokenDetails }, 1, 2)).toEqual({ start: 5, end: 11, text: "No Cap" });
    expect(getTokenSpan({ originalText, tokenDetails }, 2, 1)).toBeNull();
    expect(getTokenSpan({ originalText, tokenDetails }, 0, 99)).toBeNull();
    expect(getTokenSpan({ originalText, tokenDetails }, -1, 0)).toBeNull();
  });
});

describe("offset units", () => {
  it("reports UTF-16 offsets (an emoji before a token shifts it by 2)", () => {
    const [token] = tokenizeText("🔥bro");
    expect(token?.originalStart).toBe(2);
  });
  it("converts UTF-16 offsets to code point and grapheme offsets", () => {
    const text = "🔥 👨‍👩‍👧 bro";
    const bro = tokenizeText(text)[0]!;
    expect(bro.originalStart).toBe(text.length - 3);
    expect(utf16ToCodePointOffset(text, bro.originalStart)).toBe([...text].length - 3);
    // Before "bro": 🔥, space, family emoji, space = 4 graphemes.
    expect(utf16ToGraphemeOffset(text, bro.originalStart)).toBe(4);
  });
  it("counts a family emoji as one grapheme and one code point per component", () => {
    const family = "👨‍👩‍👧";
    expect(family.length).toBe(8);
    expect(utf16ToCodePointOffset(family, family.length)).toBe(5);
    expect(utf16ToGraphemeOffset(family, family.length)).toBe(1);
  });
  it("clamps out-of-range offsets", () => {
    expect(utf16ToCodePointOffset("abc", 99)).toBe(3);
    expect(utf16ToGraphemeOffset("abc", -5)).toBe(0);
  });
});

describe("normalizeToken", () => {
  it("applies NFC, ASCII apostrophes and lowercase in that order", () => {
    expect(normalizeToken("CAFÉ")).toBe("café");
    expect(normalizeToken("I’M")).toBe("i'm");
  });
  it("collapses repeats only when asked", () => {
    expect(normalizeToken("GOOOOD")).toBe("gooood");
    expect(normalizeToken("GOOOOD", { collapseRepeats: true })).toBe("good");
  });
});

describe("dictionary terms use the same rules as sentences", () => {
  it.each([
    ["No Cap", ["no", "cap"]],
    ["Touch Grass", ["touch", "grass"]],
    ["Main Character Energy", ["main", "character", "energy"]],
    ["Let Him Cook", ["let", "him", "cook"]],
    ["Living Rent Free", ["living", "rent", "free"]],
    ["tl;dr", ["tl", "dr"]],
  ])("%s", (term, expected) => expect(normalizeDictionaryTerm(term)).toEqual(expected));

  it("gives the same tokens as the same words typed inside a sentence", () => {
    const term = "Main Character Energy";
    const sentence = "she has MAIN-character energy!!!";
    const tokens = values(sentence);
    expect(tokens.slice(2, 5)).toEqual(normalizeDictionaryTerm(term));
  });

  it("matches the position-aware tokenizer exactly", () => {
    for (const input of ["No cap!", "I'm weak 💀", "Café au lait", "a''b", " x_y "]) {
      expect(normalizeTokenValues(input)).toEqual(values(input));
    }
  });
});
