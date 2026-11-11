/**
 * The question bank: every question the dictionary supports, indexed for quick filtering.
 * Built once per dictionary (not per render, not per session) and cached.
 */
import { DIFFICULTIES, type Difficulty, type PublicQuestion, type QuestionBank, type QuizQuestion } from "../types.ts";
import { buildQuestions, type QuizEntry } from "./questionBuilder.ts";
import { hashString } from "./random.ts";

/** A fingerprint of the bank: question ids with their correct answer text. A stored session is only valid for the same fingerprint. */
export function computeBankVersion(questions: readonly QuizQuestion[]): string {
  let a = 0x811c9dc5;
  let b = 0x9e3779b9;
  for (const q of questions) {
    const correct = q.options.find((o) => o.id === q.correctOptionId)?.text ?? "";
    const line = `${q.id}\u0001${q.difficulty}\u0001${correct}\u0002`;
    a = hashString(line, a);
    b = hashString(line, b ^ 0x85ebca6b);
  }
  return `qb1-${a.toString(16).padStart(8, "0")}${b.toString(16).padStart(8, "0")}-${questions.length}`;
}

export function buildQuestionBank(entries: readonly QuizEntry[]): QuestionBank {
  const { questions, skipped } = buildQuestions(entries);
  const byDifficulty: Record<Difficulty, QuizQuestion[]> = { easy: [], medium: [], hard: [] };
  for (const q of questions) byDifficulty[q.difficulty].push(q);
  return { questions, byId: new Map(questions.map((q) => [q.id, q])), byDifficulty, version: computeBankVersion(questions), skipped };
}

const cache = new WeakMap<readonly QuizEntry[], QuestionBank>();

/** The bank for a dictionary, built on first use and reused afterwards. */
export function getQuestionBank(dictionary: { entries: readonly QuizEntry[] }): QuestionBank {
  let bank = cache.get(dictionary.entries);
  if (!bank) {
    bank = buildQuestionBank(dictionary.entries);
    cache.set(dictionary.entries, bank);
  }
  return bank;
}

export function difficultyCounts(bank: Pick<QuestionBank, "byDifficulty">): Record<Difficulty, number> {
  return Object.fromEntries(DIFFICULTIES.map((d) => [d, bank.byDifficulty[d].length])) as Record<Difficulty, number>;
}

/** The question as a learner may see it while answering: no answer key and no explanation. */
export function toPublicQuestion(q: QuizQuestion): PublicQuestion {
  const { correctOptionId: _key, explanation: _explanation, ...visible } = q;
  void _key;
  void _explanation;
  return visible;
}
