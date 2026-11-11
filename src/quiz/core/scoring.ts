/**
 * Scoring. The only place answers are compared with the answer key, and it happens when the quiz is submitted.
 *
 *   correct      the selected option is the question's correct option
 *   incorrect    an option was selected and it is wrong
 *   unanswered   nothing was selected; it earns no point and is not counted as correct
 *   percentage   correct / total × 100, with total = the number of questions in THIS session (0 when there are none)
 */
import type { OptionId, PerformanceGrade, QuestionBank, QuestionOutcome, QuizResult, QuizSession } from "../types.ts";

export function percentageOf(correct: number, total: number): number {
  if (!Number.isFinite(total) || total <= 0) return 0;
  return Math.round((correct / total) * 1000) / 10;
}

/** Thresholds: 90 % and above excellent, 70 % good, 50 % fair, below that poor. */
export function gradeFor(percentage: number): PerformanceGrade {
  return percentage >= 90 ? "excellent" : percentage >= 70 ? "good" : percentage >= 50 ? "fair" : "poor";
}

export const GRADE_MESSAGE: Record<PerformanceGrade, string> = {
  excellent: "Chronically online, in the best way. You know your slang.",
  good: "Solid. You get most of it.",
  fair: "Getting there. Review the ones you missed.",
  poor: "Time to study. The review below explains every answer.",
};

export function secondsBetween(startedAt: string, endedAt: string): number {
  const start = Date.parse(startedAt);
  const end = Date.parse(endedAt);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return 0;
  return Math.round((end - start) / 1000);
}

/** Scores answers against the bank. Throws when a question is missing from the bank, so a damaged session is never scored. */
export function scoreAnswers(bank: Pick<QuestionBank, "byId">, questionIds: readonly string[], answers: Readonly<Record<string, OptionId>>, startedAt: string, submittedAt: string): QuizResult {
  const outcomes: QuestionOutcome[] = questionIds.map((id) => {
    const q = bank.byId.get(id);
    if (!q) throw new Error(`Question ${id} is not in the question bank.`);
    const selected = answers[id] ?? null;
    return { questionId: id, selectedOptionId: selected, correctOptionId: q.correctOptionId, isCorrect: selected !== null && selected === q.correctOptionId };
  });
  const total = outcomes.length;
  const correct = outcomes.filter((o) => o.isCorrect).length;
  const unanswered = outcomes.filter((o) => o.selectedOptionId === null).length;
  const percentage = percentageOf(correct, total);
  return { total, correct, incorrect: total - correct - unanswered, unanswered, percentage, secondsTaken: secondsBetween(startedAt, submittedAt), grade: gradeFor(percentage), outcomes };
}

export function scoreSession(bank: Pick<QuestionBank, "byId">, session: QuizSession, submittedAt: string): QuizResult {
  return scoreAnswers(bank, session.questionIds, session.answers, session.startedAt, submittedAt);
}
