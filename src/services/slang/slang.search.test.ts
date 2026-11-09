import { describe, expect, it } from "vitest";
import { createDictionary } from "./slangRepository";
import { availableSorts, DEFAULT_QUERY, queryDictionary, type DictionaryQuery } from "./slangFilters";
import { fixtureFiles, realFiles, realVerification } from "../../test/fixtures";

const dict = createDictionary(fixtureFiles);
const q = (overrides: Partial<DictionaryQuery>) => queryDictionary(dict, { ...DEFAULT_QUERY, pageSize: 50, ...overrides });
const terms = (overrides: Partial<DictionaryQuery>) => q(overrides).items.map((e) => e.term);

describe("search", () => {
  it("finds exact terms first", () => {
    expect(terms({ text: "rizz" })[0]).toBe("rizz");
  });
  it("matches partial words", () => {
    expect(terms({ text: "ri" })).toContain("rizz");
    expect(terms({ text: "suspic" })).toContain("sus");
  });
  it("is case-insensitive", () => {
    expect(terms({ text: "RIZZ" })[0]).toBe("rizz");
    expect(terms({ text: "IyKyK" })[0]).toBe("iykyk");
  });
  it("finds multi-word expressions with any spacing or punctuation", () => {
    expect(terms({ text: "no cap" })[0]).toBe("no cap");
    expect(terms({ text: "nocap" })[0]).toBe("no cap");
    expect(terms({ text: "No-Cap!" })[0]).toBe("no cap");
  });
  it("searches by meaning", () => {
    expect(terms({ text: "suspicious" })).toEqual(["sus"]);
    expect(terms({ text: "charm" })).toEqual(["rizz"]);
  });
  it("searches by abbreviation expansion", () => {
    expect(terms({ text: "if you know" })[0]).toBe("iykyk");
    expect(terms({ text: "for real" })).toEqual(expect.arrayContaining(["fr", "no cap"]));
  });
  it("searches by alternative spelling", () => {
    expect(terms({ text: "riz" })[0]).toBe("rizz");
  });
  it("searches by synonym", () => {
    expect(terms({ text: "game" })).toContain("rizz");
  });
  it("searches inside additional senses", () => {
    expect(terms({ text: "affectionate" })).toEqual(["beta"]);
  });
  it("returns nothing for unknown words or punctuation-only input", () => {
    expect(q({ text: "zzqxv" }).total).toBe(0);
    expect(q({ text: "!!!" }).total).toBe(0);
  });
  it("is deterministic", () => {
    expect(terms({ text: "a" })).toEqual(terms({ text: "a" }));
  });
});

describe("filters and sorting", () => {
  it("filters by a single category, including secondary categories", () => {
    expect(terms({ categories: ["abbreviations"] })).toEqual(["fr", "iykyk", "wtf"]);
    expect(terms({ categories: ["gaming"] })).toEqual(["sus"]);
  });
  it("combines several categories (OR)", () => {
    expect(terms({ categories: ["gaming", "aave"] })).toEqual(["no cap", "sus"]);
  });
  it("combines search with a category (AND)", () => {
    expect(terms({ text: "for real", categories: ["abbreviations"] })).toEqual(["fr"]);
  });
  it("combines region and maturity filters", () => {
    expect(terms({ region: "United States" })).toEqual(["mid"]);
    expect(terms({ hideMature: true })).not.toContain("wtf");
    expect(terms({ hideMature: false })).toContain("wtf");
  });
  it("clearing filters returns everything", () => {
    expect(q({}).total).toBe(8);
  });
  it("computes category facets from the current search, ignoring the category filter", () => {
    const result = q({ text: "for real", categories: ["abbreviations"] });
    const counts = Object.fromEntries(result.facets.map((f) => [f.id, f.count]));
    expect(counts).toEqual({ abbreviations: 1, "gen-z": 1, aave: 1 });
  });
  it("sorts A–Z and Z–A", () => {
    expect(terms({ sort: "az" })).toEqual(["beta", "fr", "iykyk", "mid", "no cap", "rizz", "sus", "wtf"]);
    expect(terms({ sort: "za" })).toEqual(["wtf", "sus", "rizz", "no cap", "mid", "iykyk", "fr", "beta"]);
  });
  it("falls back from relevance to A–Z without search text", () => {
    expect(q({ sort: "relevance" }).sort).toBe("az");
  });
  it("only offers popularity/recency sorts when the data supports them", () => {
    expect(availableSorts(dict, true)).toEqual(["relevance", "az", "za"]);
    const real = createDictionary(realFiles, realVerification);
    expect(availableSorts(real, false)).toContain("recent");
    expect(availableSorts(real, false)).not.toContain("popular");
  });
  it("paginates and clamps the page", () => {
    const page2 = q({ pageSize: 3, page: 2 });
    expect(page2.items).toHaveLength(3);
    expect(page2.pageCount).toBe(3);
    expect(q({ pageSize: 3, page: 99 }).page).toBe(3);
  });
});

describe("real dataset search", () => {
  const real = createDictionary(realFiles, realVerification);
  const top = (text: string) => queryDictionary(real, { ...DEFAULT_QUERY, text }).items[0]?.term;
  it.each([
    ["rizz", "rizz"],
    ["no cap", "no cap"],
    ["iykyk", "iykyk"],
    ["suspicious", "sus"],
    ["IYKYK", "iykyk"],
  ])("%s → %s", (query, expected) => {
    expect(top(query)).toBe(expected);
  });
  it("finds 'charm' via meanings", () => {
    const found = queryDictionary(real, { ...DEFAULT_QUERY, text: "charm" }).items.map((e) => e.term);
    expect(found).toContain("rizz");
  });
});
