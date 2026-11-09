/**
 * Whitespace normalisation: trim both ends and collapse every run of whitespace into one space.
 *
 * JavaScript's `\s` covers spaces, tabs, newlines, carriage returns, non-breaking space (U+00A0),
 * the Unicode spaces U+2000–U+200A, U+2028/U+2029, U+202F, U+205F, U+3000 and U+FEFF.
 * It does NOT cover zero-width space (U+200B); the scanner treats that as an "invisible character".
 *
 * A whole run becomes one space (never nothing), so "no\ncap" gives "no cap", not "nocap".
 */
export function normalizeWhitespace(input: string): string {
  return input.replace(/\s+/g, " ").trim();
}

/** Number of whitespace characters (not runs) in `input`. */
export function countWhitespace(input: string): number {
  let count = 0;
  for (const match of input.matchAll(/\s+/g)) count += match[0].length;
  return count;
}
