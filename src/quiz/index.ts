/**
 * SlangVerse quiz (Phase 08): a question bank built from the dictionary, duplicate-free session generation,
 * scoring and persistence. Framework-free; the React screens in `components/quiz` only call these functions.
 */
export * from "./types.ts";
export { buildQuestionBank, getQuestionBank, difficultyCounts, toPublicQuestion, computeBankVersion } from "./core/questionBank.ts";
export { buildQuestions } from "./core/questionBuilder.ts";
export type { QuizEntry } from "./core/questionBuilder.ts";
export { validateBank, validateQuestion } from "./core/bankValidator.ts";
export type { BankReport, DuplicateGroup, InvalidRecord } from "./core/bankValidator.ts";
export { generateSession, selectQuestions, startError, availableCount, estimateMinutes } from "./core/sessionGenerator.ts";
export type { GenerateOptions, GenerateResult, StartError } from "./core/sessionGenerator.ts";
export { scoreAnswers, scoreSession, percentageOf, gradeFor, secondsBetween, GRADE_MESSAGE } from "./core/scoring.ts";
export { quizReducer, unansweredCount } from "./core/sessionReducer.ts";
export type { QuizAction, QuizState } from "./core/sessionReducer.ts";
export { loadSession, saveSession, clearSession, loadRecent, rememberQuestions, validateStoredSession, QUIZ_SESSION_KEY, QUIZ_RECENT_KEY, RECENT_LIMIT } from "./core/sessionStorage.ts";
export type { LoadOutcome, RecentIds } from "./core/sessionStorage.ts";
export { classifyDifficulty, difficultyScore } from "./core/difficulty.ts";
export { shuffle, seededRandom, defaultRandom } from "./core/random.ts";
export type { Random } from "./core/random.ts";
