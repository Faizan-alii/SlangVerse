/**
 * Meaning resolution: dictionary entry ids → the meaning used for the replacement. Deterministic, no AI, and no
 * meaning is ever written here: every word comes from the Phase 02 dictionary (`entry.meaning`, `entry.senses`).
 *
 * Which entry:
 *   An expression can belong to several entries (e.g. `op`: "op" and "overpowered"). Preference order:
 *   1. the entry whose own term normalises to the matched pattern (the expression IS its headword);
 *   2. the more popular entry (very-common > common > niche > unknown);
 *   3. the smaller entry id (alphabetical), so the choice is stable.
 * Which sense: the entry's primary meaning (`entry.meaning`, which is `senses[0]`). The dictionary has no usable
 * context signal for choosing another sense, so none is claimed.
 *
 * Ambiguous = more than one meaning exists (several senses, or several entries). All meanings are kept for the UI.
 * Offensive entries are never substituted: the span stays unchanged and the reason is reported.
 * Interjections are substituted only when they stand alone as a clause (see isStandaloneClause).
 */
import type { MeaningOption, ReconciledMatch, ResolvedSlangMatch, TranslationDictionary, TranslationEntry } from "../types.ts";
import { applyCase, deriveReplacement, isStandaloneClause } from "../utils/textReplacement.ts";

const POPULARITY_RANK: Record<string, number> = { "very-common": 0, common: 1, niche: 2 };

export interface MeaningResolution {
  match: ResolvedSlangMatch;
  warnings: string[];
}

function chooseEntry(entries: TranslationEntry[], normalizedPattern: string): TranslationEntry {
  const rank = (e: TranslationEntry) => [e.normalizedTerm === normalizedPattern ? 0 : 1, POPULARITY_RANK[e.popularity ?? ""] ?? 3] as const;
  return [...entries].sort((a, b) => {
    const [a0, a1] = rank(a);
    const [b0, b1] = rank(b);
    return a0 - b0 || a1 - b1 || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  })[0]!;
}

function optionsFor(entry: TranslationEntry, isPrimaryEntry: boolean): MeaningOption[] {
  const senses = entry.senses.length > 0 ? entry.senses : [{ meaning: entry.meaning, examples: [] }];
  const options: MeaningOption[] = [];
  senses.forEach((sense, index) => {
    const replacement = deriveReplacement(sense.meaning, sense.partOfSpeech ?? entry.partOfSpeech);
    if (replacement === null) return;
    options.push({ entryId: entry.id, term: entry.term, meaning: sense.meaning, replacement, context: sense.context, isPrimary: isPrimaryEntry && index === 0 });
  });
  return options;
}

/**
 * Looks the match up in the dictionary and decides its replacement. Never throws, and never invents text: an
 * unknown id or an unusable meaning leaves the original span unchanged and says why.
 */
export function resolveMeaning(match: ReconciledMatch, dictionary: TranslationDictionary, originalText?: string): MeaningResolution {
  const warnings: string[] = [];
  const found: TranslationEntry[] = [];
  const unresolved: string[] = [];
  for (const id of match.dictionaryEntryIds) {
    const entry = dictionary.byId.get(id);
    if (entry) found.push(entry);
    else unresolved.push(id);
  }
  for (const id of unresolved) warnings.push(`"${match.matchedText}" refers to dictionary entry "${id}", which does not exist. It was left unchanged.`);

  if (found.length === 0) {
    const placeholder: MeaningOption = { entryId: match.dictionaryEntryIds[0] ?? "", term: match.matchedText, meaning: "", replacement: match.matchedText, isPrimary: true };
    return {
      warnings,
      match: {
        ...match,
        primaryEntryId: placeholder.entryId,
        category: null,
        entryStatus: null,
        meanings: [],
        selectedMeaning: placeholder,
        isAmbiguous: false,
        unresolvedEntryIds: unresolved,
        replacementText: null,
        unchangedReason: "dictionary entry not found",
      },
    };
  }

  const primary = chooseEntry(found, match.normalizedPattern);
  const ordered = [primary, ...found.filter((e) => e !== primary).sort((a, b) => (a.id < b.id ? -1 : 1))];
  const meanings = ordered.flatMap((entry) => optionsFor(entry, entry === primary));
  const base = { ...match, primaryEntryId: primary.id, category: primary.category, entryStatus: primary.status, meanings, unresolvedEntryIds: unresolved };
  const selected = meanings.find((m) => m.entryId === primary.id && m.isPrimary);

  if (!selected) {
    warnings.push(`"${match.matchedText}" has no usable meaning in the dictionary. It was left unchanged.`);
    const placeholder: MeaningOption = { entryId: primary.id, term: primary.term, meaning: primary.meaning, replacement: match.matchedText, isPrimary: true };
    return { warnings, match: { ...base, selectedMeaning: placeholder, isAmbiguous: meanings.length > 1, replacementText: null, unchangedReason: "no usable meaning" } };
  }

  const isAmbiguous = meanings.length > 1;
  if (primary.offensiveness === "offensive") {
    warnings.push(`"${match.matchedText}" is marked offensive in the dictionary, so it was not replaced.`);
    return { warnings, match: { ...base, selectedMeaning: selected, isAmbiguous, replacementText: null, unchangedReason: "offensive term" } };
  }
  // An interjection is a reply ("Bet.", "Same!"). Inside a clause ("the same shirt", "this movie") it is an ordinary
  // word, and replacing it would change the sentence wrongly, so it is only replaced when it stands alone.
  if (primary.partOfSpeech === "interjection" && originalText !== undefined && !isStandaloneClause(originalText, match.originalStart, match.originalEnd)) {
    return { warnings, match: { ...base, selectedMeaning: selected, isAmbiguous, replacementText: null, unchangedReason: "interjection used inside a clause" } };
  }
  return { warnings, match: { ...base, selectedMeaning: selected, isAmbiguous, replacementText: applyCase(selected.replacement, match.matchedText) } };
}
