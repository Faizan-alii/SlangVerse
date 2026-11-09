/**
 * Text normalisation for the dictionary search index and validator.
 *
 * Since Phase 03 this is a thin layer over the preprocessing engine (src/preprocessing), so the whole
 * project has ONE tokenizer. The only Phase 02 difference is `foldDiacritics`: dictionary search has
 * always ignored accents ("café" finds "cafe"), whereas the preprocessing pipeline keeps them.
 * "No-Cap!", "no cap" and "NO  CAP" are still the same term.
 */
import { normalizeTokenValues } from "../../preprocessing/core/textTokenizer.ts";

/** Folded, lowercase tokens joined by single spaces; apostrophes inside words are kept ("it's"). */
export function normalizeText(text: string): string {
  return normalizeTokenValues(text, { foldDiacritics: true }).join(" ");
}

/** Normalised text with spaces and apostrophes removed: "no cap" → "nocap", "it's giving" → "itsgiving". */
export function compactText(text: string): string {
  return normalizeText(text).replace(/[\s']/g, "");
}

/** Words of a normalised text. Apostrophes are dropped so "it's" indexes as "its". */
export function tokenize(text: string): string[] {
  return normalizeTokenValues(text, { foldDiacritics: true }).map((t) => t.replace(/'/g, ""));
}

/** URL-safe id from a term: "No Cap" → "no-cap", "W/E" → "w-e". */
export function slugify(text: string): string {
  return tokenize(text).join("-") || "entry";
}

/** Common English words skipped when indexing long definitions, so "a" doesn't match everything. */
export const STOP_WORDS: ReadonlySet<string> = new Set(
  "a an the and or but of to in on at for with by from as is are was were be been being it its this that these those you your yours i me my we our they them their he him his she her not no so very just than then there what when who how".split(
    " ",
  ),
);
