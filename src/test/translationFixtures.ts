/**
 * Small hand-built dictionaries for Translation tests. They have the same shape as the real Dictionary, so the
 * real DFA and Regex engines can be built from them. Test data only: never part of the application.
 */
import type { CategoryId, PartOfSpeech, SlangSense } from "../data/slang/slang.types";
import type { TranslationDictionary, TranslationEntry } from "../translation/types";

export interface FixtureEntryInput {
  id: string;
  term: string;
  meaning: string;
  pos?: PartOfSpeech;
  extraSenses?: SlangSense[];
  alt?: string[];
  popularity?: "very-common" | "common" | "niche";
  offensive?: boolean;
  category?: CategoryId;
}

export type FixtureDictionary = TranslationDictionary & { entries: Array<{ id: string; term: string; alternativeSpellings: string[]; abbreviations: string[] }> };

export function makeDictionary(inputs: FixtureEntryInput[]): FixtureDictionary {
  const byId = new Map<string, TranslationEntry>();
  const entries: FixtureDictionary["entries"] = [];
  for (const i of inputs) {
    byId.set(i.id, {
      id: i.id,
      term: i.term,
      normalizedTerm: i.term.toLowerCase().replace(/[^\p{L}\p{N}']+/gu, " ").trim(),
      meaning: i.meaning,
      senses: [{ meaning: i.meaning, examples: [] }, ...(i.extraSenses ?? [])],
      category: i.category ?? "gen-z",
      partOfSpeech: i.pos ?? "noun",
      status: "current",
      offensiveness: i.offensive ? "offensive" : "none",
      popularity: i.popularity,
    });
    entries.push({ id: i.id, term: i.term, alternativeSpellings: i.alt ?? [], abbreviations: [] });
  }
  return { byId, entries };
}

/** The slang used by the brief's examples, with plain meanings written in the dictionary's own style. */
export const sampleDictionary = (): FixtureDictionary =>
  makeDictionary([
    { id: "no-cap", term: "no cap", pos: "phrase", meaning: "No lie; I'm being completely honest.", alt: ["nocap"] },
    { id: "bro", term: "bro", meaning: "Friend; casual word for a person." },
    { id: "fire", term: "fire", pos: "adjective", meaning: "Amazing, excellent." },
    { id: "mid", term: "mid", pos: "adjective", meaning: "Average, mediocre, nothing special." },
    { id: "rizz", term: "rizz", meaning: "Charm; the ability to attract a romantic interest.", alt: ["riz"], extraSenses: [{ meaning: "To flirt successfully.", examples: [], context: "dating" }] },
    { id: "delulu", term: "delulu", pos: "adjective", meaning: "Delusional, often about romance or big dreams." },
    { id: "let-him-cook", term: "let him cook", pos: "phrase", meaning: "Let someone continue; they're onto something." },
    { id: "main", term: "main", meaning: "The primary character or account." },
    { id: "main-character", term: "main character", meaning: "The lead person in a story." },
    { id: "main-character-energy", term: "main character energy", pos: "phrase", meaning: "Confidence that makes you feel like the lead in your own story." },
    { id: "cap", term: "cap", meaning: "A lie or exaggeration." },
    { id: "bet", term: "bet", pos: "interjection", meaning: "Okay; sounds good; agreed." },
    { id: "same", term: "same", pos: "interjection", meaning: "I relate; me too." },
    { id: "slur", term: "slur", offensive: true, meaning: "An offensive word." },
    { id: "op", term: "op", pos: "acronym", popularity: "common", meaning: "Original poster; the person who started a thread." },
    { id: "overpowered", term: "overpowered", pos: "adjective", alt: ["op"], popularity: "niche", meaning: "Too strong to be fair." },
  ]);
