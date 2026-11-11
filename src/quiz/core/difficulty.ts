/**
 * Difficulty classification. A question's difficulty is a score built from how hard the question is, not a label
 * put on a rewritten question:
 *
 *   type          what the learner must do        meaning 0 · recognition 1 · abbreviation 1 · context 2 · distinction 4
 *   familiarity   how widely known the entry's    mainstream categories 0 · specialist communities 2 · regional slang 3
 *                 community is
 *   status        dated, historical or emerging expressions are harder to know:  +2
 *   length        phrases of three words +1, of four or more words +2
 *   contextual    a question whose answer depends on a labelled context (the entry's other senses are distractors): +4
 *
 *   score ≤ 1  → easy      score 2–3 → medium      score ≥ 4 → hard
 *
 * The dictionary records no popularity figures, so none are used or implied: familiarity is the entry's category.
 */
import type { CategoryId } from "../../data/slang/slang.types.ts";
import type { Difficulty, QuestionType } from "../types.ts";

/** Categories most people meet in everyday online life. */
export const MAINSTREAM_CATEGORIES: ReadonlySet<CategoryId> = new Set<CategoryId>(["gen-z", "abbreviations", "social-media", "memes", "tiktok", "instagram", "twitter-x", "friendship", "dating", "catchphrases", "school"]);
/** Slang that mostly belongs to one region. */
export const REGIONAL_CATEGORIES: ReadonlySet<CategoryId> = new Set<CategoryId>(["british", "australian", "south-asian", "filipino"]);

const TYPE_WEIGHT: Record<QuestionType, number> = { meaning: 0, recognition: 1, abbreviation: 1, context: 2, distinction: 4 };

export interface DifficultyInput {
  type: QuestionType;
  category: CategoryId;
  status: string;
  tokenCount: number;
  /** True for a question that depends on a labelled context. */
  contextual?: boolean;
}

export function familiarityWeight(category: CategoryId): number {
  if (MAINSTREAM_CATEGORIES.has(category)) return 0;
  return REGIONAL_CATEGORIES.has(category) ? 3 : 2;
}

export function difficultyScore(input: DifficultyInput): number {
  let score = TYPE_WEIGHT[input.type] + familiarityWeight(input.category);
  if (input.status === "dated" || input.status === "historical" || input.status === "emerging") score += 2;
  if (input.tokenCount === 3) score += 1;
  else if (input.tokenCount >= 4) score += 2;
  if (input.contextual) score += 4;
  return score;
}

export function difficultyFromScore(score: number): Difficulty {
  return score <= 1 ? "easy" : score <= 3 ? "medium" : "hard";
}

export function classifyDifficulty(input: DifficultyInput): Difficulty {
  return difficultyFromScore(difficultyScore(input));
}
