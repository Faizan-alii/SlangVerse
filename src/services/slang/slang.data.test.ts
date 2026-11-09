import { describe, expect, it } from "vitest";
import { compactText, normalizeText, slugify, tokenize } from "./slangNormalizer";
import { validateRecord, validateRecords } from "../../data/slang/slang.schema";
import { createDictionary } from "./slangRepository";
import { CATEGORY_IDS } from "../../data/slang/slang.categories";
import { fixtureFiles, realFiles, realVerification } from "../../test/fixtures";

describe("normalization", () => {
  it("lowercases, trims and collapses whitespace", () => {
    expect(normalizeText("  No   CAP  ")).toBe("no cap");
  });
  it("treats punctuation as spaces and unifies apostrophes", () => {
    expect(normalizeText("No-Cap!")).toBe("no cap");
    expect(normalizeText("It’s giving")).toBe("it's giving");
  });
  it("strips accents", () => {
    expect(normalizeText("Café")).toBe("cafe");
  });
  it("compacts spacing and punctuation so variants compare equal", () => {
    expect(compactText("no cap")).toBe(compactText("NoCap"));
    expect(compactText("tl;dr")).toBe("tldr");
  });
  it("tokenizes and slugifies", () => {
    expect(tokenize("It's giving!")).toEqual(["its", "giving"]);
    expect(slugify("No Cap")).toBe("no-cap");
  });
});

describe("validation", () => {
  it("accepts a well-formed record", () => {
    const issues = validateRecord({ term: "bet", meaning: "Okay.", pos: "interjection", examples: ["Bet."] }, "t.json");
    expect(issues.filter((i) => i.level === "error")).toEqual([]);
  });

  it("detects missing required fields and invalid values", () => {
    const issues = validateRecord({ term: " ", meaning: "", pos: "verbish", offensiveness: "spicy", status: "old", tone: ["loud"], foo: 1 }, "t.json");
    const messages = issues.filter((i) => i.level === "error").map((i) => i.message);
    expect(messages).toEqual(
      expect.arrayContaining([
        "term is required",
        "meaning is required",
        'pos "verbish" is invalid',
        'offensiveness "spicy" is invalid',
        'status "old" is invalid',
        'tone "loud" is invalid',
        'unknown field "foo"',
      ]),
    );
  });

  it("validates sense and source structures", () => {
    const issues = validateRecord({ term: "x", meaning: "y", pos: "noun", examples: ["x"], senses: [{ meaning: "" }], sources: [{ url: "ftp://bad" }] }, "t.json");
    const messages = issues.map((i) => i.message);
    expect(messages).toContain("senses[0].meaning is required");
    expect(messages).toContain("senses[0].examples must be a list of sentences");
    expect(messages).toContain("source.name is required");
  });

  it("rejects unknown categories", () => {
    const result = validateRecords([{ file: "x.json", category: "not-a-category", entries: [{ term: "a", meaning: "b" }] }]);
    expect(result.valid).toHaveLength(0);
    expect(result.issues[0]?.message).toMatch(/unknown category/);
  });

  it("detects duplicate terms across spelling variants and keeps the first", () => {
    const result = validateRecords([
      { file: "a.json", category: "gen-z", entries: [{ term: "no cap", meaning: "a", pos: "phrase", examples: ["x"] }] },
      { file: "b.json", category: "aave", entries: [{ term: "No-Cap", id: "no-cap-again", meaning: "b", pos: "phrase", examples: ["x"] }] },
    ]);
    expect(result.valid).toHaveLength(1);
    expect(result.duplicateCount).toBe(1);
    expect(result.issues.some((i) => /duplicate term/.test(i.message))).toBe(true);
  });

  it("detects duplicate ids", () => {
    const result = validateRecords([
      { file: "a.json", category: "gen-z", entries: [{ term: "one", id: "same", meaning: "a", pos: "noun", examples: ["x"] }, { term: "two", id: "same", meaning: "b", pos: "noun", examples: ["x"] }] },
    ]);
    expect(result.duplicateCount).toBe(1);
  });

  it("does not merge different terms that share a meaning", () => {
    const result = validateRecords([
      { file: "a.json", category: "gen-z", entries: [{ term: "fire", meaning: "Amazing.", pos: "adjective", examples: ["x"] }, { term: "lit", meaning: "Amazing.", pos: "adjective", examples: ["x"] }] },
    ]);
    expect(result.valid).toHaveLength(2);
  });

  it("supports multiple meanings as senses", () => {
    const dict = createDictionary(fixtureFiles);
    const beta = dict.byId.get("beta")!;
    expect(beta.senses).toHaveLength(2);
    expect(beta.senses[1]?.context).toBe("South Asia");
  });
});

describe("real dataset", () => {
  const dict = createDictionary(realFiles, realVerification);

  it("has no invalid or duplicate records", () => {
    expect(dict.invalidCount).toBe(0);
    expect(dict.duplicateCount).toBe(0);
    expect(dict.issues.filter((i) => i.level === "error")).toEqual([]);
  });

  it("has a substantial number of entries with unique ids", () => {
    expect(dict.entries.length).toBeGreaterThanOrEqual(1000);
    expect(new Set(dict.entries.map((e) => e.id)).size).toBe(dict.entries.length);
  });

  it("gives every entry a term, meaning and valid categories", () => {
    for (const e of dict.entries) {
      expect(e.term.trim()).not.toBe("");
      expect(e.meaning.trim()).not.toBe("");
      for (const c of e.categories) expect(CATEGORY_IDS.has(c)).toBe(true);
    }
  });

  it("attaches Wiktionary sources only to corroborated or attested entries", () => {
    for (const e of dict.entries) {
      const hasWiktionary = e.sources.some((s) => s.name === "Wiktionary");
      expect(hasWiktionary).toBe(e.verification !== "unverified");
    }
  });

  it("sorts entries alphabetically", () => {
    const terms = dict.entries.map((e) => e.normalizedTerm);
    expect([...terms].sort()).toEqual(terms);
  });
});
