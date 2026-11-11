/**
 * Types for the SlangVerse quiz (Phase 08).
 *
 * The question bank is built FROM the Phase 02 dictionary: every question names a dictionary entry (`slangId`),
 * its correct answer is that entry's own wording, and its distractors are other entries' wording. Nothing is
 * invented and nothing is generated at runtime by a model. Everything here is framework-free.
 */
import type { CategoryId } from "../data/slang/slang.types";

export type Difficulty = "easy" | "medium" | "hard";
export const DIFFICULTIES: readonly Difficulty[] = ["easy", "medium", "hard"];

/** The question counts the setup screen offers. */
export const QUESTION_COUNTS = [10, 20, 30] as const;
export type QuestionCount = (typeof QUESTION_COUNTS)[number];

/**
 * meaning       term → meaning                         "What does “rizz” mean?"
 * recognition   meaning → term                         "Which slang expression means “…”?"
 * context       a dictionary example sentence → meaning, or a labelled context → meaning
 * abbreviation  abbreviation → what it stands for
 * distinction   two look-alike expressions: which meaning belongs to the first?
 */
export type QuestionType = "meaning" | "recognition" | "context" | "abbreviation" | "distinction";

export type OptionId = "a" | "b" | "c" | "d";
export const OPTION_IDS: readonly OptionId[] = ["a", "b", "c", "d"];

export interface QuizOption {
  id: OptionId;
  text: string;
}

/** A question including its answer key. Lives in the bank and in scoring only. */
export interface QuizQuestion {
  /** Unique and stable for a given dictionary entry, type and sense, e.g. "meaning-rizz". */
  id: string;
  /** The dictionary entry this question is about. */
  slangId: string;
  slangTerm: string;
  difficulty: Difficulty;
  category: CategoryId;
  questionType: QuestionType;
  question: string;
  /** Exactly four options. */
  options: QuizOption[];
  correctOptionId: OptionId;
  explanation: string;
  /** The example sentence or context label the question uses, when it has one. */
  context?: string;
  /** Where the answer comes from. */
  source: string;
}

/** What a learner may see while answering: the question without its answer key. */
export type PublicQuestion = Omit<QuizQuestion, "correctOptionId" | "explanation">;

export interface QuestionBank {
  questions: QuizQuestion[];
  byId: ReadonlyMap<string, QuizQuestion>;
  byDifficulty: Record<Difficulty, QuizQuestion[]>;
  /** Hash of every question id and its correct answer text: a stored session is only valid for the same bank. */
  version: string;
  /** Entries that produced no question, with the reason (for the dataset report). */
  skipped: Array<{ slangId: string; reason: string }>;
}

export interface SessionConfig {
  difficulty: Difficulty;
  count: QuestionCount;
}

export type QuizStatus = "active" | "submitted";

/** One quiz session. Persisted without the answer key. */
export interface QuizSession {
  id: string;
  bankVersion: string;
  config: SessionConfig;
  /** The selected question ids, in the order they are shown. Fixed for the whole session. */
  questionIds: string[];
  /** questionId → chosen option id. */
  answers: Record<string, OptionId>;
  currentIndex: number;
  status: QuizStatus;
  startedAt: string;
  submittedAt?: string;
  /** Set once, at submission. */
  result?: QuizResult;
}

export interface QuestionOutcome {
  questionId: string;
  selectedOptionId: OptionId | null;
  correctOptionId: OptionId;
  isCorrect: boolean;
}

export interface QuizResult {
  total: number;
  correct: number;
  incorrect: number;
  unanswered: number;
  /** correct / total × 100, rounded to one decimal place. 0 when total is 0. */
  percentage: number;
  /** Whole seconds between start and submission. */
  secondsTaken: number;
  grade: PerformanceGrade;
  outcomes: QuestionOutcome[];
}

export type PerformanceGrade = "excellent" | "good" | "fair" | "poor";
