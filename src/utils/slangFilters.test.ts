import { describe, expect, it } from "vitest";
import { findSample, normalizePhrase } from "./slangFilters";
import { translationSamples } from "../data/translatorSamples";

describe("Phase 01 sample matcher (now built on the shared tokenizer)", () => {
  it("ignores case, punctuation and extra spacing", () => {
    expect(normalizePhrase("No cap, that outfit is fire!")).toBe("no cap that outfit is fire");
    expect(findSample(translationSamples, "NO   CAP that OUTFIT is fire")?.id).toBe("s1");
    expect(findSample(translationSamples, "no-cap, that outfit is fire!!!")?.id).toBe("s1");
  });
  it("does not match different text or empty input", () => {
    expect(findSample(translationSamples, "something else entirely")).toBeUndefined();
    expect(findSample(translationSamples, "   ")).toBeUndefined();
  });
});
