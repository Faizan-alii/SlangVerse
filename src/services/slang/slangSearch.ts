/**
 * In-memory search index for the dictionary.
 *
 * Built once per dataset, then each query only touches matching entries:
 *  - two inverted indexes (token → entry positions):
 *      names: term, alternative spellings, abbreviations, expansion, synonyms (all words kept)
 *      text:  meanings and definitions (common English stop words skipped)
 *  - sorted token lists for prefix lookups by binary search ("suspic" → "suspicious")
 *  - a map of compact forms ("nocap") for exact matches that ignore spaces/punctuation
 * Ranking is deterministic: score, then alphabetical, then id.
 */
import type { SlangEntry } from "../../data/slang/slang.types.ts";
import { compactText, STOP_WORDS, tokenize } from "./slangNormalizer.ts";

interface EntryKeys {
  compactTerm: string;
  compactNames: string[];
  termTokens: Set<string>;
  nameTokens: Set<string>;
  textTokens: Set<string>;
}

export interface SearchHit {
  /** Position of the entry in the array the index was built from. */
  index: number;
  score: number;
}

/** Shortest query word that is prefix-matched against meanings (shorter words must match whole words). */
const MIN_TEXT_PREFIX = 3;

function addPosting(map: Map<string, number[]>, token: string, position: number) {
  const list = map.get(token);
  if (!list) map.set(token, [position]);
  else if (list[list.length - 1] !== position) list.push(position);
}

/** First index in sorted `tokens` whose value is >= `prefix`. */
function lowerBound(tokens: string[], prefix: string): number {
  let lo = 0;
  let hi = tokens.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (tokens[mid]! < prefix) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

export class SlangSearchIndex {
  private readonly keys: EntryKeys[];
  private readonly namePostings = new Map<string, number[]>();
  private readonly textPostings = new Map<string, number[]>();
  private readonly compactPostings = new Map<string, number[]>();
  private readonly sortedNameTokens: string[];
  private readonly sortedTextTokens: string[];
  private readonly sortedCompacts: string[];

  private readonly entries: readonly SlangEntry[];

  // Plain field (not a TS parameter property) so Node's type-stripping can run this file in scripts.
  constructor(entries: readonly SlangEntry[]) {
    this.entries = entries;
    this.keys = entries.map((entry, position) => {
      const names = [...entry.alternativeSpellings, ...entry.abbreviations, ...(entry.standsFor ? [entry.standsFor] : [])];
      const compactNames = names.map(compactText).filter(Boolean);
      const termTokens = new Set(tokenize(entry.term));
      const nameTokens = new Set([...names, ...entry.synonyms].flatMap(tokenize));
      // The main meaning is also senses[0], so collect distinct strings before tokenizing.
      const texts = new Set<string>([entry.meaning]);
      if (entry.definition) texts.add(entry.definition);
      for (const s of entry.senses) {
        texts.add(s.meaning);
        if (s.definition) texts.add(s.definition);
        if (s.context) texts.add(s.context);
      }
      const textTokens = new Set<string>();
      for (const text of texts) for (const t of tokenize(text)) if (!STOP_WORDS.has(t)) textTokens.add(t);

      for (const t of termTokens) addPosting(this.namePostings, t, position);
      for (const t of nameTokens) addPosting(this.namePostings, t, position);
      for (const t of textTokens) addPosting(this.textPostings, t, position);
      const compactTerm = compactText(entry.term);
      for (const c of new Set([compactTerm, ...compactNames])) addPosting(this.compactPostings, c, position);

      return { compactTerm, compactNames, termTokens, nameTokens, textTokens };
    });
    this.sortedNameTokens = [...this.namePostings.keys()].sort();
    this.sortedTextTokens = [...this.textPostings.keys()].sort();
    this.sortedCompacts = [...this.compactPostings.keys()].sort();
  }

  get size(): number {
    return this.entries.length;
  }

  /** Entry positions whose token in `postings` starts with `prefix`. */
  private collectPrefix(sorted: string[], postings: Map<string, number[]>, prefix: string, into: Set<number>) {
    for (let i = lowerBound(sorted, prefix); i < sorted.length && sorted[i]!.startsWith(prefix); i++) {
      for (const p of postings.get(sorted[i]!)!) into.add(p);
    }
  }

  /** Entries matching one query word anywhere it is allowed to match. */
  private candidatesFor(word: string): Set<number> {
    const found = new Set<number>();
    this.collectPrefix(this.sortedNameTokens, this.namePostings, word, found);
    if (!STOP_WORDS.has(word)) {
      if (word.length >= MIN_TEXT_PREFIX) this.collectPrefix(this.sortedTextTokens, this.textPostings, word, found);
      else for (const p of this.textPostings.get(word) ?? []) found.add(p);
    }
    return found;
  }

  /**
   * Returns every matching entry with a relevance score (unsorted; the filters module sorts).
   * All content words must match (AND). A query that equals or begins a term's compact form
   * ("nocap", "iyk") also matches, so spacing and punctuation don't matter.
   */
  search(query: string): SearchHit[] {
    const words = tokenize(query);
    const compactQuery = compactText(query);
    if (!compactQuery) return [];

    // Stop words ("for", "no", "the") still boost ranking, but only gate matching when the query is
    // nothing but stop words. So "for real" finds "seriously; for real", and "no" alone still works.
    const contentWords = words.filter((w) => !STOP_WORDS.has(w));
    const required = contentWords.length > 0 ? contentWords : words;

    let candidates: Set<number> | null = null;
    for (const word of required) {
      const forWord = this.candidatesFor(word);
      if (candidates === null) {
        candidates = forWord;
      } else {
        const current: Set<number> = candidates;
        candidates = new Set([...current].filter((p) => forWord.has(p)));
      }
      if (candidates.size === 0) break;
    }
    const all = candidates ?? new Set<number>();
    if (compactQuery.length >= 2) this.collectPrefix(this.sortedCompacts, this.compactPostings, compactQuery, all);

    const hits: SearchHit[] = [];
    for (const index of all) hits.push({ index, score: this.score(this.keys[index]!, words, compactQuery) });
    return hits;
  }

  private score(keys: EntryKeys, words: string[], compactQuery: string): number {
    let score = 0;
    if (keys.compactTerm === compactQuery) score += 1000;
    else if (keys.compactNames.includes(compactQuery)) score += 900;
    else if (keys.compactTerm.startsWith(compactQuery)) score += 700 - Math.min(keys.compactTerm.length - compactQuery.length, 50);
    else if (keys.compactNames.some((n) => n.startsWith(compactQuery))) score += 500;

    for (const word of words) {
      if (keys.termTokens.has(word)) score += 60;
      else if (hasPrefix(keys.termTokens, word)) score += 40;
      else if (keys.nameTokens.has(word)) score += 30;
      else if (hasPrefix(keys.nameTokens, word)) score += 20;
      else if (keys.textTokens.has(word)) score += 12;
      else if (hasPrefix(keys.textTokens, word)) score += 6;
    }
    return score;
  }
}

function hasPrefix(tokens: Set<string>, prefix: string): boolean {
  for (const t of tokens) if (t.startsWith(prefix)) return true;
  return false;
}
