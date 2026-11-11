/**
 * Search history (Phase 08). Each record is one translation the learner ran on the Translator page.
 */
export type HistoryStatus = "translated" | "partial" | "no_slang_found" | "failed";
export const HISTORY_STATUSES: readonly HistoryStatus[] = ["translated", "partial", "no_slang_found", "failed"];

export interface SearchHistoryItem {
  id: string;
  /** Exactly what was typed. */
  originalText: string;
  /** The translation produced, when there was one. */
  translatedText?: string;
  /** Dictionary terms that were recognised. */
  detectedSlang: string[];
  /** ISO 8601 time of the search. */
  searchedAt: string;
  status: HistoryStatus;
}

export interface NewHistoryItem {
  originalText: string;
  translatedText?: string;
  detectedSlang?: readonly string[];
  status: HistoryStatus;
}

/** Why history could not be written to storage, when it could not. */
export type PersistProblem = "unavailable" | "quota" | "error" | null;

export interface HistorySnapshot {
  /** Newest first. */
  items: readonly SearchHistoryItem[];
  /** True when the last write to storage failed; the history then exists only in memory for this visit. */
  persistProblem: PersistProblem;
}
