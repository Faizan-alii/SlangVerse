import { describe, expect, it } from "vitest";
import { foldDiacritics, normalizeUnicode } from "./unicodeNormalizer";
import { normalizeCase } from "./caseNormalizer";
import { countWhitespace, normalizeWhitespace } from "./whitespaceNormalizer";
import { collapseRepeatedCharacters } from "./creativeSpelling";
import { normalizeApostrophes, stripPunctuation } from "./punctuationProcessor";

describe("normalizeUnicode (NFC)", () => {
  it("makes composed and decomposed accents identical", () => {
    const composed = "café";
    const decomposed = "café";
    expect(composed).not.toBe(decomposed);
    expect(normalizeUnicode(decomposed)).toBe(composed);
    expect(normalizeUnicode(composed)).toBe(composed);
  });
  it("keeps accents and compatibility characters (it is not NFKC)", () => {
    expect(normalizeUnicode("café")).toBe("café");
    expect(normalizeUnicode("ﬁne")).toBe("ﬁne");
    expect(normalizeUnicode("²")).toBe("²");
  });
  it("does not corrupt emoji or other scripts", () => {
    for (const s of ["🔥", "❤️", "👨‍👩‍👧", "🇵🇰", "👍🏽", "مرحبا", "你好", "こんにちは", "Привет"]) expect(normalizeUnicode(s)).toBe(s);
  });
  it("returns plain ASCII unchanged", () => {
    expect(normalizeUnicode("No cap, bro!")).toBe("No cap, bro!");
  });
});

describe("foldDiacritics (Phase 02 compatibility only)", () => {
  it("removes accents and folds compatibility forms", () => {
    expect(foldDiacritics("Café")).toBe("Cafe");
    expect(foldDiacritics("ＲＩＺＺ")).toBe("RIZZ");
  });
});

describe("normalizeCase", () => {
  it.each([
    ["RIZZ", "rizz"],
    ["RiZz", "rizz"],
    ["SUS", "sus"],
    ["No Cap", "no cap"],
    ["IYKYK", "iykyk"],
  ])("%s → %s", (input, expected) => expect(normalizeCase(input)).toBe(expected));
  it("is locale-independent (Turkish dotted/dotless I behaves the same everywhere)", () => {
    expect(normalizeCase("TITLE")).toBe("title");
  });
});

describe("normalizeWhitespace", () => {
  it.each([
    ["no cap", "no cap"],
    ["no    cap", "no cap"],
    ["  rizz  ", "rizz"],
    ["no\ncap", "no cap"],
    ["no\t\tcap", "no cap"],
    ["no\r\n\r\ncap", "no cap"],
    ["no cap", "no cap"],
    ["no　cap", "no cap"],
    ["no cap", "no cap"],
  ])("%j → %j", (input, expected) => expect(normalizeWhitespace(input)).toBe(expected));
  it("never merges words", () => {
    expect(normalizeWhitespace("a\nb")).toBe("a b");
  });
  it("returns an empty string for whitespace-only input", () => {
    expect(normalizeWhitespace(" \n\t   ")).toBe("");
  });
  it("counts whitespace characters, not runs", () => {
    expect(countWhitespace("a  b\n c")).toBe(4);
    expect(countWhitespace("abc")).toBe(0);
  });
});

describe("apostrophes", () => {
  it("writes every apostrophe variant as ASCII", () => {
    expect(normalizeApostrophes("don’t it‘s aʼb c`d e´f")).toBe("don't it's a'b c'd e'f");
  });
});

describe("stripPunctuation (text-level view of the policy)", () => {
  it("replaces separators with spaces and keeps contractions", () => {
    expect(stripPunctuation("No cap, bro!").trim().replace(/\s+/g, " ")).toBe("No cap bro");
    expect(stripPunctuation("don't!!!").trim()).toBe("don't");
  });
});

describe("collapseRepeatedCharacters (optional)", () => {
  it.each([
    ["goooood", "good"],
    ["brooooo", "broo"],
    ["yessss", "yess"],
    ["cool", "cool"],
    ["too", "too"],
    ["aaa", "aa"],
    ["lmaoooo", "lmaoo"],
  ])("%s → %s", (input, expected) => expect(collapseRepeatedCharacters(input)).toBe(expected));
  it("supports a different limit and never goes below 1", () => {
    expect(collapseRepeatedCharacters("sooo", 1)).toBe("so");
    expect(collapseRepeatedCharacters("sooo", 0)).toBe("so");
  });
  it("handles emoji as single characters", () => {
    expect(collapseRepeatedCharacters("🔥🔥🔥🔥", 2)).toBe("🔥🔥");
  });
});
