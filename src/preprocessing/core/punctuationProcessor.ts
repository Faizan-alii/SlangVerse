/**
 * Punctuation processing and scanning.
 *
 * `scanText` is the single place that decides what is a word, what is an emoji and what is a separator.
 * It reads the ORIGINAL text once, left to right, and returns exact character ranges, so token
 * positions never have to be guessed with `indexOf`.
 *
 * Policy
 *  - A WORD is a run of letters/digits (any script) and combining marks. It must start with a letter or digit.
 *  - An apostrophe is part of a word only when it sits BETWEEN two letters/digits:
 *      don't, I'm, it's, rock 'n' roll → "n"   (but a leading/trailing apostrophe is punctuation: 'rizz' → rizz, dogs' → dogs)
 *    Straight ('), curly (‘ ’), modifier (ʼ), backtick (`) and acute (´) all count; they are written as "'" in the
 *    normalised value, while `TokenDetail.value` keeps the original character.
 *  - Everything else separates words, including hyphens, slashes, underscores, dots and symbols:
 *      no-cap → no, cap      w/o → w, o      tl;dr → tl, dr      3.14 → 3, 14      #rizz → rizz
 *    Splitting on hyphens matches how the Phase 02 dictionary has always normalised terms.
 *  - Emoji are neither words nor plain punctuation (see emojiProcessor.ts).
 *  - Control characters, zero-width/format characters and unpaired surrogates are separators too, and are
 *    counted so the service can warn about them.
 *  - Numbers are ordinary tokens ("2k", "24", "5g"). They are not interpreted.
 */
import type { ScanResult, SeparatorCounts } from "../types.ts";
import { EMOJI_RE, KEYCAP_RE } from "./emojiProcessor.ts";

/** letter/digit, then letters/digits/marks, optionally repeated with an internal apostrophe + letter/digit start. */
const WORD_RE = /[\p{L}\p{N}][\p{L}\p{N}\p{M}]*(?:['‘’ʼ`´][\p{L}\p{N}][\p{L}\p{N}\p{M}]*)*/uy;

const APOSTROPHE_VARIANTS = /[‘’ʼ`´]/g;
const WHITESPACE_CHAR = /\s/;
const PUNCTUATION_CHAR = /[\p{P}\p{S}]/u;

/** Writes every apostrophe variant as ASCII "'". */
export function normalizeApostrophes(input: string): string {
  return input.replace(APOSTROPHE_VARIANTS, "'");
}

type Kind = "whitespace" | "punctuation" | "other";

function classifyAscii(code: number): Kind {
  if (code === 32 || (code >= 9 && code <= 13)) return "whitespace";
  if (code < 32 || code === 127) return "other";
  return "punctuation";
}

function classifyOther(text: string, index: number): { kind: Kind; length: number } {
  const cp = text.codePointAt(index) ?? 0;
  const length = cp > 0xffff ? 2 : 1;
  const ch = text.slice(index, index + length);
  if (WHITESPACE_CHAR.test(ch)) return { kind: "whitespace", length };
  if (PUNCTUATION_CHAR.test(ch)) return { kind: "punctuation", length };
  return { kind: "other", length };
}

function isAsciiAlnum(code: number): boolean {
  return (code >= 48 && code <= 57) || (code >= 65 && code <= 90) || (code >= 97 && code <= 122);
}

/** One left-to-right pass over `text`. Linear time; the regexes cannot backtrack catastrophically. */
export function scanText(text: string): ScanResult {
  const words: ScanResult["words"] = [];
  const emojis: ScanResult["emojis"] = [];
  const counts: SeparatorCounts = { whitespace: 0, punctuation: 0, other: 0 };
  const n = text.length;
  let i = 0;

  while (i < n) {
    const code = text.charCodeAt(i);

    if (code < 0x80) {
      // Keycap emoji such as 1️⃣ start with a digit, # or *.
      if (code === 0x23 || code === 0x2a || (code >= 0x30 && code <= 0x39)) {
        KEYCAP_RE.lastIndex = i;
        if (KEYCAP_RE.test(text)) {
          emojis.push({ start: i, end: KEYCAP_RE.lastIndex, wordsBefore: words.length });
          i = KEYCAP_RE.lastIndex;
          continue;
        }
      }
      if (isAsciiAlnum(code)) {
        WORD_RE.lastIndex = i;
        WORD_RE.test(text);
        words.push({ start: i, end: WORD_RE.lastIndex });
        i = WORD_RE.lastIndex;
        continue;
      }
      counts[classifyAscii(code)]++;
      i++;
      continue;
    }

    EMOJI_RE.lastIndex = i;
    if (EMOJI_RE.test(text)) {
      emojis.push({ start: i, end: EMOJI_RE.lastIndex, wordsBefore: words.length });
      i = EMOJI_RE.lastIndex;
      continue;
    }
    WORD_RE.lastIndex = i;
    if (WORD_RE.test(text)) {
      words.push({ start: i, end: WORD_RE.lastIndex });
      i = WORD_RE.lastIndex;
      continue;
    }
    const { kind, length } = classifyOther(text, i);
    counts[kind]++;
    i += length;
  }

  return { words, emojis, counts };
}

/**
 * Text-level view of the punctuation policy: the same input with every separator and emoji replaced by a
 * space and apostrophes unified. Useful for display and tests; the pipeline itself works from `scanText` ranges.
 */
export function stripPunctuation(input: string): string {
  const { words } = scanText(input);
  let out = "";
  let cursor = 0;
  for (const word of words) {
    out += " ".repeat(word.start - cursor) + normalizeApostrophes(input.slice(word.start, word.end));
    cursor = word.end;
  }
  return out;
}
