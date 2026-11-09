import type { SlangCategory, SlangEntry } from "../types/slang";

/**
 * Sample dictionary for Phase 01 UI work.
 * Later phases will derive DFA alphabets and regex patterns from this list,
 * so `id` values should stay stable.
 */
export const slangEntries: SlangEntry[] = [
  { id: "rizz", term: "Rizz", meaning: "Charm; the ability to attract someone", category: "Compliment", example: "He walked in and his rizz was unmatched." },
  { id: "delulu", term: "Delulu", meaning: "Delusional, usually in a hopeful way", category: "Vibe", example: "I'm a little delulu about getting front-row tickets." },
  { id: "sus", term: "Sus", meaning: "Suspicious or questionable", category: "Judgement", example: "That last-minute excuse was kinda sus." },
  { id: "no-cap", term: "No Cap", meaning: "No lie; for real", category: "Agreement", example: "That was the best pizza I've had, no cap." },
  { id: "slay", term: "Slay", meaning: "To do something amazingly well", category: "Compliment", example: "You absolutely slayed that presentation." },
  { id: "mid", term: "Mid", meaning: "Average, nothing special", category: "Judgement", example: "The sequel was honestly mid." },
  { id: "bet", term: "Bet", meaning: "Okay; agreed", category: "Agreement", example: "Meet at six? Bet." },
  { id: "fire", term: "Fire", meaning: "Amazing, excellent", category: "Compliment", example: "This playlist is fire." },
  { id: "bussin", term: "Bussin", meaning: "Really good, especially food", category: "Compliment", example: "Grandma's biryani is bussin." },
  { id: "situationship", term: "Situationship", meaning: "A relationship that's more than friends but undefined", category: "Relationship", example: "We're not dating, it's a situationship." },
  { id: "ate", term: "Ate", meaning: "Did something perfectly", category: "Compliment", example: "She ate that dance routine." },
  { id: "lowkey", term: "Lowkey", meaning: "Slightly; secretly", category: "Vibe", example: "I'm lowkey excited for Monday." },
  { id: "highkey", term: "Highkey", meaning: "Openly; very much", category: "Vibe", example: "I highkey need a nap." },
  { id: "its-giving", term: "It's Giving", meaning: "It has the vibe of…", category: "Vibe", example: "This outfit? It's giving main character." },
  { id: "ick", term: "The Ick", meaning: "A sudden feeling of being turned off", category: "Relationship", example: "He chewed with his mouth open and I got the ick." },
  { id: "bruh", term: "Bruh", meaning: "Expression of disbelief", category: "Reaction", example: "Bruh, the exam is tomorrow?" },
  { id: "say-less", term: "Say Less", meaning: "Understood, no need to explain", category: "Agreement", example: "Free food in the lobby? Say less." },
  { id: "ratio", term: "Ratio", meaning: "When replies outnumber likes, signalling disagreement", category: "Reaction", example: "That hot take got ratioed instantly." },
];

export const slangCategories: SlangCategory[] = ["Compliment", "Vibe", "Reaction", "Agreement", "Judgement", "Relationship"];

/** Ids featured on the home page "Popular slang" grid, in display order. */
export const popularSlangIds = ["rizz", "delulu", "sus", "no-cap", "slay", "mid", "bet", "fire"] as const;

export function getSlangById(id: string): SlangEntry | undefined {
  return slangEntries.find((entry) => entry.id === id);
}
