/** A category groups slang terms in the dictionary and filters. */
export type SlangCategory = "Compliment" | "Vibe" | "Reaction" | "Agreement" | "Judgement" | "Relationship";

export interface SlangEntry {
  /** Stable id, used as React key and future DFA token id. */
  id: string;
  term: string;
  meaning: string;
  category: SlangCategory;
  example: string;
}

/**
 * A hand-written sample used by the Phase 01 translator preview.
 * These are NOT produced by an engine; they exist so the UI can be
 * designed and reviewed before the DFA/regex engine lands.
 */
export interface TranslationSample {
  id: string;
  input: string;
  output: string;
  /** Ids of SlangEntry items that appear in `input`. */
  slangIds: string[];
}

export interface QuizQuestion {
  id: string;
  prompt: string;
  options: string[];
  answerIndex: number;
  explanation: string;
}
