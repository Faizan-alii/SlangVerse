import { describe, expect, it } from "vitest";
import { applyCase, deriveReplacement, isStandaloneClause, rewriteByPosition } from "./textReplacement";
import { matchIdentity, sameSet, tokenLength } from "./matchIdentity";

describe("deriveReplacement (dictionary gloss → replacement text)", () => {
  it.each([
    ["Charm; the ability to attract a romantic interest.", "noun", "Charm"],
    ["No lie; I'm being completely honest.", "phrase", "No lie"],
    ["Amazing, excellent.", "adjective", "Amazing"],
    ["Average, mediocre, nothing special.", "adjective", "Average"],
    ["Delusional, often about romance or big dreams, sometimes said proudly.", "adjective", "Delusional"],
    ["Slightly, secretly, or a little bit.", "adverb", "Slightly"],
    ["Okay; sounds good; agreed.", "interjection", "Okay"],
    ["Let someone continue; they're onto something.", "phrase", "Let someone continue"],
    ["Did something exceptionally well (often 'ate that' or 'ate and left no crumbs').", "verb", "Did something exceptionally well"],
    ["One-word reply meaning 'I strongly agree with this'.", "interjection", "I strongly agree with this"],
    ["'Leet': elite; also leetspeak.", "noun", "Leet: elite"],
    ["Am not / is not / have not", "verb", "Am not / is not / have not"],
    ["Okay / I see / really", "interjection", "Okay / I see / really"],
  ] as const)("%s", (gloss, pos, expected) => {
    expect(deriveReplacement(gloss, pos)).toBe(expected);
  });

  it("keeps a comma list for nouns and phrases, and long first items for adjectives", () => {
    expect(deriveReplacement("Cats, dogs and birds.", "noun")).toBe("Cats, dogs and birds");
    expect(deriveReplacement("Holding an opinion confidently, regardless of others.", "adjective")).toBe("Holding an opinion confidently, regardless of others");
  });

  it("never adds words: the result is always a part of the gloss", () => {
    for (const gloss of ["Charm; the ability.", "A lie or exaggeration.", "Average, mediocre.", "Slightly (a bit)."]) {
      const r = deriveReplacement(gloss, "adjective")!;
      expect(gloss.toLowerCase().includes(r.toLowerCase().split(" ")[0]!)).toBe(true);
    }
  });

  it("returns null for blank or unusable glosses and never throws", () => {
    for (const gloss of ["", "   ", "(only a note)", ";", "...", 5 as unknown as string, null as unknown as string]) expect(deriveReplacement(gloss, "noun")).toBeNull();
  });

  it("keeps apostrophes inside words", () => {
    expect(deriveReplacement("Isn't it; yes.", "phrase")).toBe("Isn't it");
  });
});

describe("applyCase", () => {
  it("follows the capitalisation of the original span", () => {
    expect(applyCase("charm", "rizz")).toBe("charm");
    expect(applyCase("charm", "Rizz")).toBe("Charm");
    expect(applyCase("charm", "RIZZ")).toBe("CHARM");
    expect(applyCase("Charm", "rizz")).toBe("charm");
  });

  it("does not shout multi-word replacements", () => {
    expect(applyCase("no lie", "NO CAP")).toBe("No lie");
    expect(applyCase("No lie", "no cap")).toBe("no lie");
    expect(applyCase("let someone continue", "Let Him Cook")).toBe("Let someone continue");
  });

  it("keeps the pronoun I and words with their own capitals", () => {
    expect(applyCase("I relate", "same")).toBe("I relate");
    expect(applyCase("I'm fine", "ok")).toBe("I'm fine");
    expect(applyCase("TikTok's personalised feed", "fyp")).toBe("TikTok's personalised feed");
    expect(applyCase("Original poster", "op")).toBe("original poster");
  });

  it("a one-letter all-caps span is not treated as shouting", () => {
    expect(applyCase("charm", "R")).toBe("Charm");
  });

  it("leaves text without letters alone", () => {
    expect(applyCase("1337", "x")).toBe("1337");
  });
});

describe("rewriteByPosition", () => {
  it("replaces by position, so repeated words are not confused", () => {
    const text = "bro, bro, bro";
    const r = rewriteByPosition(text, [{ start: 5, end: 8, text: "friend" }]);
    expect(r.text).toBe("bro, friend, bro");
    expect(r.placed).toEqual([{ start: 5, end: 11 }]);
  });

  it("copies unchanged text exactly (punctuation, spacing, newlines, emoji) and replaces every span once", () => {
    const text = "😀 BRO!!!\n  no cap??";
    const r = rewriteByPosition(text, [
      { start: 3, end: 6, text: "Friend" },
      { start: 12, end: 18, text: "No lie" },
    ]);
    expect(r.text).toBe("😀 Friend!!!\n  No lie??");
    expect(r.text.slice(r.placed[1]!.start, r.placed[1]!.end)).toBe("No lie");
  });

  it("returns the text unchanged when there is nothing to replace", () => {
    expect(rewriteByPosition("same text", []).text).toBe("same text");
  });

  it("throws RangeError for overlapping, reversed or out-of-range spans instead of building a wrong sentence", () => {
    expect(() => rewriteByPosition("abcdef", [{ start: 0, end: 3, text: "x" }, { start: 2, end: 4, text: "y" }])).toThrow(RangeError);
    expect(() => rewriteByPosition("abc", [{ start: 2, end: 1, text: "x" }])).toThrow(RangeError);
    expect(() => rewriteByPosition("abc", [{ start: 0, end: 9, text: "x" }])).toThrow(RangeError);
    expect(() => rewriteByPosition("abc", [{ start: 0.5, end: 2, text: "x" }])).toThrow(RangeError);
  });

  it("does not modify the original string", () => {
    const original = "no cap";
    rewriteByPosition(original, [{ start: 0, end: 6, text: "No lie" }]);
    expect(original).toBe("no cap");
  });
});

describe("isStandaloneClause", () => {
  it.each([
    ["Bet.", 0, 3, true],
    ["Same!", 0, 4, true],
    ["bet", 0, 3, true],
    ["Okay, bet, see you", 6, 9, true],
    ["  same  ", 2, 6, true],
    ["(bet)", 1, 4, true],
    ["I have the same shirt", 11, 15, false],
    ["this movie is mid", 0, 4, false],
    ["yeah bet", 5, 8, false],
    ["bet you can", 0, 3, false],
  ] as const)("%j [%i,%i) → %s", (text, start, end, expected) => {
    expect(isStandaloneClause(text, start, end)).toBe(expected);
  });
});

describe("match identity", () => {
  const base = { normalizedPattern: "bro", startTokenIndex: 0, endTokenIndex: 0, originalStart: 0, originalEnd: 3 };
  it("is equal for the same occurrence and different for a repeated word", () => {
    expect(matchIdentity(base)).toBe(matchIdentity({ ...base }));
    expect(matchIdentity(base)).not.toBe(matchIdentity({ ...base, startTokenIndex: 1, endTokenIndex: 1, originalStart: 5, originalEnd: 8 }));
  });
  it("separates different patterns at the same place", () => {
    expect(matchIdentity(base)).not.toBe(matchIdentity({ ...base, normalizedPattern: "bro bro", endTokenIndex: 1 }));
  });
  it("helpers", () => {
    expect(tokenLength({ startTokenIndex: 2, endTokenIndex: 4 })).toBe(3);
    expect(sameSet(["a", "b"], ["b", "a"])).toBe(true);
    expect(sameSet(["a"], ["a", "b"])).toBe(false);
  });
});
