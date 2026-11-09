const ASCII_ONLY = /^[\x00-\x7F]*$/;
const COMBINING_MARKS = /\p{M}+/gu;

/**
 * Unicode normalisation, default strategy: NFC (canonical composition).
 *
 * Why NFC: "é" can be written as one code point (U+00E9) or as "e" + a combining accent (U+0065 U+0301).
 * NFC makes both the same string, without changing what the characters mean. We deliberately do NOT use
 * NFKC/NFKD for matching text, because they rewrite characters (e.g. "ﬁ" → "fi", "²" → "2") and strip
 * accents, which loses information. Emoji are unaffected by NFC.
 *
 * Plain-ASCII input is returned as-is (NFC cannot change it), which keeps the common case fast.
 */
export function normalizeUnicode(input: string): string {
  return ASCII_ONLY.test(input) ? input : input.normalize("NFC");
}

/**
 * Compatibility fold: NFKD, then drop combining marks ("Café" → "Cafe", "ＲＩＺＺ" → "RIZZ").
 * NOT part of the default pipeline. It exists because the Phase 02 dictionary search has always
 * ignored accents; it calls this through `normalizeTokenValues(..., { foldDiacritics: true })`.
 */
export function foldDiacritics(input: string): string {
  return ASCII_ONLY.test(input) ? input : input.normalize("NFKD").replace(COMBINING_MARKS, "");
}
