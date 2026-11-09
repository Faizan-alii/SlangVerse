/**
 * Text normalisation shared by the validator, the search index and future DFA/regex phases.
 * Every comparison in the dictionary goes through these functions, so "No-Cap!", "no cap" and
 * "NO  CAP" are the same term.
 */

const APOSTROPHES = /[‘’ʼ`´]/g;
const DIACRITICS = /\p{M}+/gu;
const NON_WORD = /[^\p{L}\p{N}']+/gu;

/** Lowercase, strip accents, unify apostrophes, turn punctuation into spaces, collapse whitespace. */
export function normalizeText(text: string): string {
  // Fast path: plain ASCII (almost all slang) needs no Unicode decomposition.
  const base = /^[\x00-\x7F]*$/.test(text) ? text : text.normalize("NFKD").replace(DIACRITICS, "");
  return base
    .replace(APOSTROPHES, "'")
    .toLowerCase()
    .replace(NON_WORD, " ")
    .replace(/(^|\s)'+|'+(?=\s|$)/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

/** Normalised text with spaces and apostrophes removed: "no cap" → "nocap", "it's giving" → "itsgiving". */
export function compactText(text: string): string {
  return normalizeText(text).replace(/[\s']/g, "");
}

/** Words of a normalised text. Apostrophes are dropped so "it's" indexes as "its". */
export function tokenize(text: string): string[] {
  const normalized = normalizeText(text).replace(/'/g, "");
  return normalized ? normalized.split(" ") : [];
}

/** URL-safe id from a term: "No Cap" → "no-cap", "W/E" → "w-e". */
export function slugify(text: string): string {
  return normalizeText(text).replace(/'/g, "").replace(/\s+/g, "-") || "entry";
}

/** Common English words skipped when indexing long definitions, so "a" doesn't match everything. */
export const STOP_WORDS: ReadonlySet<string> = new Set(
  "a an the and or but of to in on at for with by from as is are was were be been being it its this that these those you your yours i me my we our they them their he him his she her not no so very just than then there what when who how".split(
    " ",
  ),
);
