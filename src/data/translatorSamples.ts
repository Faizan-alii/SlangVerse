import type { TranslationSample } from "../types/slang";

/**
 * Hand-written translations for the Phase 01 preview.
 * The UI only shows a result when the input matches one of these exactly,
 * and labels it as a sample. No translation engine exists yet.
 */
export const translationSamples: TranslationSample[] = [
  { id: "s1", input: "No cap, that outfit is fire!", output: "Honestly, that outfit is amazing!", slangIds: ["no-cap", "fire"] },
  { id: "s2", input: "Bro has zero rizz, kinda sus", output: "He has no charm at all, which is a bit suspicious.", slangIds: ["rizz", "sus"] },
  { id: "s3", input: "The movie was mid but the snacks were bussin", output: "The movie was average, but the snacks were really good.", slangIds: ["mid", "bussin"] },
  { id: "s4", input: "She slayed the exam, I'm lowkey jealous", output: "She did amazingly on the exam; I'm slightly jealous.", slangIds: ["slay", "lowkey"] },
];

export const TRANSLATOR_MAX_CHARS = 280;
