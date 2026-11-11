/**
 * Session generation. This is the only place questions are chosen, and it runs once per quiz, never during rendering.
 *
 *   1. eligible = every bank question of the chosen difficulty (identified by question id);
 *   2. if there are fewer than the requested count, refuse (no silent reduction, no mixing in other difficulties);
 *   3. shuffle with Fisher–Yates; unseen questions come before recently used ones, so a restart is fresh when possible;
 *   4. take questions until the count is reached, first at most one question per slang term (more variety), and only
 *      if that is not possible, allow a second question about the same term;
 *   5. shuffle the final selection and store only the question ids in the session.
 * A question id can never be taken twice, because ids are tracked in a set and the result is checked before it is returned.
 */
import { defaultRandom, newId, shuffle, type Random } from "./random.ts";
import type { Difficulty, QuestionBank, QuizQuestion, QuizSession, SessionConfig } from "../types.ts";

export type StartError = { kind: "insufficient"; difficulty: Difficulty; requested: number; available: number; message: string };

export type GenerateResult = { ok: true; session: QuizSession } | { ok: false; error: StartError };

export interface GenerateOptions {
  random?: Random;
  /** Ids used in recent sessions of this difficulty; unseen questions are preferred. */
  recentIds?: readonly string[];
  now?: () => Date;
  sessionId?: string;
}

export function availableCount(bank: Pick<QuestionBank, "byDifficulty">, difficulty: Difficulty): number {
  return bank.byDifficulty[difficulty].length;
}

/** Why a quiz of this size and difficulty cannot start, or null when it can. */
export function startError(bank: Pick<QuestionBank, "byDifficulty">, config: SessionConfig): StartError | null {
  const available = availableCount(bank, config.difficulty);
  if (available >= config.count) return null;
  return {
    kind: "insufficient",
    difficulty: config.difficulty,
    requested: config.count,
    available,
    message: `There are only ${available} unique ${config.difficulty} questions, so a ${config.count}-question quiz cannot be made. Choose fewer questions or another difficulty.`,
  };
}

/** Picks `count` distinct questions. Exported for tests. */
export function selectQuestions(pool: readonly QuizQuestion[], count: number, random: Random, recentIds: readonly string[] = []): QuizQuestion[] {
  const recent = new Set(recentIds);
  const unseen = shuffle(pool.filter((q) => !recent.has(q.id)), random);
  const seen = shuffle(pool.filter((q) => recent.has(q.id)), random);
  const ordered = [...unseen, ...seen];

  const chosenIds = new Set<string>();
  const chosenTerms = new Set<string>();
  const chosen: QuizQuestion[] = [];
  for (const q of ordered) {
    if (chosen.length === count) break;
    if (chosenIds.has(q.id) || chosenTerms.has(q.slangId)) continue;
    chosenIds.add(q.id);
    chosenTerms.add(q.slangId);
    chosen.push(q);
  }
  for (const q of ordered) {
    if (chosen.length === count) break;
    if (chosenIds.has(q.id)) continue;
    chosenIds.add(q.id);
    chosen.push(q);
  }
  return shuffle(chosen, random);
}

export function generateSession(bank: QuestionBank, config: SessionConfig, options: GenerateOptions = {}): GenerateResult {
  const error = startError(bank, config);
  if (error) return { ok: false, error };
  const random = options.random ?? defaultRandom();
  const selected = selectQuestions(bank.byDifficulty[config.difficulty], config.count, random, options.recentIds);
  const ids = selected.map((q) => q.id);
  if (ids.length !== config.count || new Set(ids).size !== ids.length) {
    // Cannot happen with a valid pool; refusing is safer than starting a quiz with a wrong length or a repeat.
    return { ok: false, error: { kind: "insufficient", difficulty: config.difficulty, requested: config.count, available: new Set(ids).size, message: "The question set could not be built without repeats." } };
  }
  return {
    ok: true,
    session: {
      id: options.sessionId ?? newId(random, "quiz-"),
      bankVersion: bank.version,
      config: { ...config },
      questionIds: ids,
      answers: {},
      currentIndex: 0,
      status: "active",
      startedAt: (options.now?.() ?? new Date()).toISOString(),
    },
  };
}

/** Rough reading time, derived from the questions' own length (about 200 words a minute plus a few seconds to choose). */
export function estimateMinutes(questions: readonly QuizQuestion[]): number {
  const words = questions.reduce((sum, q) => sum + q.question.split(/\s+/).length + q.options.reduce((s, o) => s + o.text.split(/\s+/).length, 0), 0);
  return Math.max(1, Math.round((words / 200) + (questions.length * 8) / 60));
}
