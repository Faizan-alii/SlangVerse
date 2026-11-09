/**
 * Tokenisation: turns text into an ordered list of word tokens with exact positions.
 *
 * The tokenizer scans the ORIGINAL text (see punctuationProcessor.scanText), so every token knows its
 * exact slice of the input. Each token is then normalised on its own (NFC → apostrophes → lowercase),
 * and the normalised text is simply the tokens joined with single spaces. Because normalisation never
 * moves a token, original positions cannot drift.
 *
 * No stop words are removed ("is", "the", "bro" all stay): later slang patterns depend on the words around them.
 */
import type { Span, TokenDetail } from "../types.ts";
import { collapseRepeatedCharacters } from "./creativeSpelling.ts";
import { normalizeCase } from "./caseNormalizer.ts";
import { foldDiacritics, normalizeUnicode } from "./unicodeNormalizer.ts";
import { normalizeApostrophes, scanText } from "./punctuationProcessor.ts";

export interface TokenNormalizeOptions {
  /** Collapse runs of one character longer than `maxRepeat`. Off by default. */
  collapseRepeats?: boolean;
  maxRepeat?: number;
}

/** Normalises one raw word: NFC, ASCII apostrophes, lowercase, (optional) repeat collapsing. */
export function normalizeToken(raw: string, options: TokenNormalizeOptions = {}): string {
  let value = normalizeCase(normalizeApostrophes(normalizeUnicode(raw)));
  if (options.collapseRepeats) value = collapseRepeatedCharacters(value, options.maxRepeat ?? 2);
  return value;
}

/** Builds TokenDetails from word spans, assigning positions in the joined normalised text. */
export function buildTokenDetails(text: string, words: Span[], options: TokenNormalizeOptions = {}): TokenDetail[] {
  const details: TokenDetail[] = new Array<TokenDetail>(words.length);
  let normalizedCursor = 0;
  for (let index = 0; index < words.length; index++) {
    const word = words[index]!;
    const value = text.slice(word.start, word.end);
    const normalizedValue = normalizeToken(value, options);
    details[index] = {
      value,
      normalizedValue,
      tokenIndex: index,
      originalStart: word.start,
      originalEnd: word.end,
      normalizedStart: normalizedCursor,
      normalizedEnd: normalizedCursor + normalizedValue.length,
    };
    normalizedCursor += normalizedValue.length + 1; // +1 for the single joining space
  }
  return details;
}

/** Tokens of `input` with original and normalised positions. */
export function tokenizeText(input: string, options: TokenNormalizeOptions = {}): TokenDetail[] {
  return buildTokenDetails(input, scanText(input).words, options);
}

export interface TokenValueOptions extends TokenNormalizeOptions {
  /**
   * Also fold accents and compatibility characters (NFKD, marks removed) BEFORE tokenising.
   * Used by the Phase 02 dictionary search, which ignores accents. Off for the preprocessing pipeline.
   */
  foldDiacritics?: boolean;
}

/**
 * Normalised token values without positions: the lightweight path for dictionary terms and search.
 * With `foldDiacritics` off it returns exactly the same values as `tokenizeText(...)` (tested).
 */
export function normalizeTokenValues(input: string, options: TokenValueOptions = {}): string[] {
  const text = options.foldDiacritics ? foldDiacritics(input) : input;
  const { words } = scanText(text);
  const values: string[] = new Array<string>(words.length);
  for (let i = 0; i < words.length; i++) values[i] = normalizeToken(text.slice(words[i]!.start, words[i]!.end), options);
  return values;
}

/**
 * Token sequence of a dictionary term, e.g. "Main Character Energy" → ["main", "character", "energy"].
 * It runs the identical normalisation as user sentences, so a term and the same words typed in a
 * sentence always produce the same tokens. Use this (not a separate normaliser) to build DFA/regex patterns.
 */
export function normalizeDictionaryTerm(term: string): string[] {
  return normalizeTokenValues(term);
}
