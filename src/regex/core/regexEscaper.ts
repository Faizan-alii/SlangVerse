/**
 * Safe regex source building. Dictionary text is DATA, never regex source: every token is escaped before it is
 * placed in a pattern, and user input is never compiled at all (it is only the text the patterns run on).
 */

/**
 * Characters that are special in a regular expression with the `u` flag. In `u` mode only these "syntax characters"
 * may be escaped with a backslash (`\-` outside a character class is a SyntaxError), so this is the exact set.
 */
const SYNTAX_CHARACTERS = /[\\^$.*+?()[\]{}|/]/g;

/** `c++` → `c\+\+`. The result matches the input text literally. */
export function escapeRegexLiteral(text: string): string {
  return text.replace(SYNTAX_CHARACTERS, "\\$&");
}

/**
 * A "word character" for boundary purposes: letters, numbers, combining marks, underscore and the apostrophe that
 * Phase 03 keeps inside tokens ("don't"). A pattern may only match when it is not glued to one of these, so `bet`
 * does not match inside `better`, `alphabet`, `bet2`, `bet_x` or `bet's`.
 *
 * This is the brief's `[\p{L}\p{N}_]` plus `\p{M}` (so a combining accent cannot be split off) and `'` (so `can`
 * does not match inside `can't`). `\b` is not used: it is ASCII-only and wrong for Unicode letters.
 */
export const WORD_CHARACTER_CLASS = String.raw`[\p{L}\p{N}\p{M}_']`;
export const BOUNDARY_BEFORE = `(?<!${WORD_CHARACTER_CLASS})`;
export const BOUNDARY_AFTER = `(?!${WORD_CHARACTER_CLASS})`;

/** Whitespace between tokens of a multi-word pattern: one or more of any whitespace (space, tab, newline, …). */
export const TOKEN_SEPARATOR = String.raw`\s+`;

/** Escaped body of a pattern: `["no","cap"]` → `no\s+cap`. No boundaries. */
export function buildPatternBody(tokens: readonly string[]): string {
  return tokens.map(escapeRegexLiteral).join(TOKEN_SEPARATOR);
}

/** Standalone regex source for one pattern, with Unicode boundaries. Use with the `u` flag. */
export function buildPatternSource(tokens: readonly string[]): string {
  return `${BOUNDARY_BEFORE}${buildPatternBody(tokens)}${BOUNDARY_AFTER}`;
}
