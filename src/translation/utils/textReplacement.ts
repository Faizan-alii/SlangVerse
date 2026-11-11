/**
 * Replacement text and position-aware rewriting.
 *
 * The dictionary stores each meaning as a gloss ("Charm; the ability to attract a romantic interest."), not as a
 * word that can be dropped into a sentence. `deriveReplacement` shortens a gloss by fixed rules and never adds words:
 *   0. a gloss of the form "… meaning 'X'" becomes X;
 *   1. remove parenthetical notes; *   2. keep the text before the first ";" or the first sentence end;
 *   3. for adjectives, adverbs and interjections, keep the first comma item when it has at most three words;
 *   4. drop trailing punctuation.
 * No inflection or grammar repair is attempted (documented limitation).
 */
import type { PartOfSpeech } from "../../data/slang/slang.types.ts";

const COMMA_ITEM_POS: ReadonlySet<PartOfSpeech> = new Set<PartOfSpeech>(["adjective", "adverb", "interjection"]);
const MAX_COMMA_ITEM_WORDS = 3;

/** The short replacement for a dictionary gloss, or null when nothing usable remains. */
export function deriveReplacement(gloss: string, partOfSpeech: PartOfSpeech): string | null {
  if (typeof gloss !== "string") return null;
  const cleaned = gloss.replace(/\s*\([^)]*\)/g, "").replace(/\s+/g, " ").trim();
  if (cleaned === "") return null;

  const quoted = /(?:^|\s)meaning\s+['"“‘]([^'"”’]+)['"”’]/.exec(cleaned);
  let text = quoted ? quoted[1]!.trim() : cleaned.split(";")[0]!;
  const sentenceEnd = text.search(/[.!?](\s|$)/);
  if (sentenceEnd > 0) text = text.slice(0, sentenceEnd);
  text = text.trim();

  if (COMMA_ITEM_POS.has(partOfSpeech) && text.includes(",")) {
    const first = text.split(",")[0]!.trim();
    if (first !== "" && first.split(" ").length <= MAX_COMMA_ITEM_WORDS) text = first;
  }

  // Quote marks that wrap a word (not apostrophes inside words such as "ain't").
  text = text.replace(/(^|\s)['"“‘]+/g, "$1").replace(/['"”’]+(?=[\s,.;:!?]|$)/g, "");
  text = text.replace(/[\s.,:;!?]+$/g, "").trim();
  if (text === "") return null;
  return text;
}

const LETTER = /\p{L}/u;
const UPPER = /\p{Lu}/u;

/** True when the span has at least two letters and every letter is uppercase ("RIZZ", "NO CAP"). */
function isAllCaps(span: string): boolean {
  const letters = [...span].filter((c) => LETTER.test(c));
  return letters.length >= 2 && letters.every((c) => UPPER.test(c));
}

function firstLetterIndex(text: string): number {
  for (let i = 0; i < text.length; i++) if (LETTER.test(text[i]!)) return i;
  return -1;
}

/**
 * Applies the capitalisation style of the original span to the replacement:
 *   - ALL CAPS span and a one-word replacement  → UPPERCASE ("RIZZ" → "CHARM");
 *   - ALL CAPS span and a longer replacement    → capitalised like a normal phrase (never shouted word by word);
 *   - first letter uppercase                    → first letter uppercase ("Rizz" → "Charm");
 *   - otherwise                                 → first letter lowercase ("rizz" → "charm").
 * A first word that is "I", a contraction of "I", or has an inner capital ("TikTok's") keeps its own capitals.
 */
export function applyCase(replacement: string, originalSpan: string): string {
  const at = firstLetterIndex(replacement);
  if (at < 0) return replacement;
  const singleWord = !/\s/.test(replacement);
  if (isAllCaps(originalSpan) && singleWord) return replacement.toUpperCase();

  const originalAt = firstLetterIndex(originalSpan);
  const wantUpper = originalAt >= 0 && UPPER.test(originalSpan[originalAt]!);
  const firstWord = replacement.slice(at).split(/\s/)[0]!;
  const keepsOwnCase = /^I($|['’])/.test(firstWord) || /\p{Lu}/u.test(firstWord.slice(1));

  const head = replacement.slice(0, at);
  const letter = replacement[at]!;
  const rest = replacement.slice(at + 1);
  if (wantUpper) return head + letter.toUpperCase() + rest;
  return keepsOwnCase ? replacement : head + letter.toLowerCase() + rest;
}

const CLAUSE_START = new Set([".", "!", "?", ",", ";", ":", "—", "–", "…", "\n", "(", "[", '"', "'", "“", "‘"]);
const CLAUSE_END = new Set([".", "!", "?", ",", ";", ":", "—", "–", "…", "\n", ")", "]", '"', "'", "”", "’"]);
const INLINE_SPACE = /[ \t ]/;

/**
 * True when the span stands alone as a clause: it starts the text or follows punctuation, and it ends the text or is
 * followed by punctuation. Used for interjections ("Bet.", "Same!"), which are replies, not parts of a sentence.
 */
export function isStandaloneClause(text: string, start: number, end: number): boolean {
  let before = start - 1;
  while (before >= 0 && INLINE_SPACE.test(text[before]!)) before--;
  let after = end;
  while (after < text.length && INLINE_SPACE.test(text[after]!)) after++;
  const startsClause = before < 0 || CLAUSE_START.has(text[before]!);
  const endsClause = after >= text.length || CLAUSE_END.has(text[after]!);
  return startsClause && endsClause;
}

export interface Replacement {
  start: number;
  end: number;
  text: string;
}

export interface RewriteResult {
  text: string;
  /** Where each replacement landed in the new text, in input order. */
  placed: Array<{ start: number; end: number }>;
}

/**
 * Rewrites `original` by position: unchanged text is copied between spans and each span is replaced once.
 * Spans must be sorted, inside the text and non-overlapping (the validator checks this); otherwise this throws
 * a RangeError rather than produce a wrong sentence. `String.replace` is never used, so repeated words cannot
 * be replaced at the wrong place.
 */
export function rewriteByPosition(original: string, replacements: readonly Replacement[]): RewriteResult {
  let out = "";
  let cursor = 0;
  const placed: Array<{ start: number; end: number }> = [];
  for (const r of replacements) {
    if (!Number.isInteger(r.start) || !Number.isInteger(r.end) || r.start < cursor || r.end < r.start || r.end > original.length) {
      throw new RangeError(`Invalid replacement span [${r.start}, ${r.end}) for text of length ${original.length}`);
    }
    out += original.slice(cursor, r.start);
    const start = out.length;
    out += r.text;
    placed.push({ start, end: out.length });
    cursor = r.end;
  }
  return { text: out + original.slice(cursor), placed };
}
