/**
 * Persistence of the quiz session and of recently used questions, under versioned localStorage keys.
 *
 * Only ids and answers are stored, never the answer key. On load a session is accepted only if it is fully
 * consistent with the CURRENT question bank (same bank version, every id present, right difficulty, right length,
 * no repeats, valid answers); otherwise it is discarded with a reason, and no question is ever silently replaced.
 */
import { isRecord, readJson, removeKey, writeJson, type StorageLike } from "../../storage/safeStorage.ts";
import { DIFFICULTIES, OPTION_IDS, QUESTION_COUNTS, type Difficulty, type OptionId, type QuestionBank, type QuestionCount, type QuizResult, type QuizSession } from "../types.ts";

export const QUIZ_SESSION_KEY = "slangverse_quiz_session_v1";
export const QUIZ_RECENT_KEY = "slangverse_quiz_recent_v1";
/** Recently used ids are kept per difficulty, newest last. */
export const RECENT_LIMIT = 200;

export type LoadOutcome = { kind: "none" } | { kind: "restored"; session: QuizSession } | { kind: "discarded"; reason: string };

const isOption = (value: unknown): value is OptionId => typeof value === "string" && (OPTION_IDS as readonly string[]).includes(value);

function parseResult(value: unknown, session: QuizSession): QuizResult | null {
  if (!isRecord(value) || !Array.isArray(value.outcomes)) return null;
  if (value.outcomes.length !== session.questionIds.length) return null;
  return value as unknown as QuizResult;
}

/** Checks a stored value against the bank and returns a session or the reason it cannot be used. */
export function validateStoredSession(value: unknown, bank: Pick<QuestionBank, "byId" | "version">): { ok: true; session: QuizSession } | { ok: false; reason: string } {
  if (!isRecord(value)) return { ok: false, reason: "the saved quiz was not readable" };
  if (value.bankVersion !== bank.version) return { ok: false, reason: "the question set has changed since this quiz was saved" };
  const config = value.config;
  if (!isRecord(config) || !(DIFFICULTIES as readonly unknown[]).includes(config.difficulty) || !(QUESTION_COUNTS as readonly unknown[]).includes(config.count)) return { ok: false, reason: "the saved quiz has an invalid setup" };
  const ids = value.questionIds;
  if (!Array.isArray(ids) || ids.some((id) => typeof id !== "string")) return { ok: false, reason: "the saved quiz has no question list" };
  if (ids.length !== config.count) return { ok: false, reason: "the saved quiz has the wrong number of questions" };
  if (new Set(ids).size !== ids.length) return { ok: false, reason: "the saved quiz repeats a question" };
  for (const id of ids as string[]) {
    const q = bank.byId.get(id);
    if (!q) return { ok: false, reason: "the saved quiz refers to a question that no longer exists" };
    if (q.difficulty !== config.difficulty) return { ok: false, reason: "the saved quiz mixes difficulties" };
  }
  const answers = isRecord(value.answers) ? value.answers : null;
  if (!answers) return { ok: false, reason: "the saved answers were not readable" };
  const cleanAnswers: Record<string, OptionId> = {};
  for (const [id, option] of Object.entries(answers)) {
    if (!(ids as string[]).includes(id) || !isOption(option)) return { ok: false, reason: "the saved answers do not match the questions" };
    cleanAnswers[id] = option;
  }
  const status = value.status;
  if (status !== "active" && status !== "submitted") return { ok: false, reason: "the saved quiz has an unknown status" };
  const currentIndex = typeof value.currentIndex === "number" && Number.isInteger(value.currentIndex) ? value.currentIndex : 0;
  if (typeof value.id !== "string" || typeof value.startedAt !== "string" || Number.isNaN(Date.parse(value.startedAt))) return { ok: false, reason: "the saved quiz has no valid start time" };
  const session: QuizSession = {
    id: value.id,
    bankVersion: bank.version,
    config: { difficulty: config.difficulty as Difficulty, count: config.count as QuestionCount },
    questionIds: ids as string[],
    answers: cleanAnswers,
    currentIndex: Math.min(Math.max(0, currentIndex), (ids as string[]).length - 1),
    status,
    startedAt: value.startedAt,
  };
  if (status === "submitted") {
    if (typeof value.submittedAt !== "string") return { ok: false, reason: "the saved result has no submission time" };
    const result = parseResult(value.result, session);
    if (!result) return { ok: false, reason: "the saved result was not readable" };
    session.submittedAt = value.submittedAt;
    session.result = result;
  }
  return { ok: true, session };
}

export function loadSession(storage: StorageLike | null, bank: Pick<QuestionBank, "byId" | "version">): LoadOutcome {
  const read = readJson(storage, QUIZ_SESSION_KEY);
  if (read.kind === "missing" || read.kind === "unavailable") return { kind: "none" };
  if (read.kind === "corrupt") return { kind: "discarded", reason: "the saved quiz was damaged" };
  const checked = validateStoredSession(read.value, bank);
  return checked.ok ? { kind: "restored", session: checked.session } : { kind: "discarded", reason: checked.reason };
}

export function saveSession(storage: StorageLike | null, session: QuizSession): boolean {
  return writeJson(storage, QUIZ_SESSION_KEY, session).ok;
}

export function clearSession(storage: StorageLike | null): void {
  removeKey(storage, QUIZ_SESSION_KEY);
}

export type RecentIds = Record<Difficulty, string[]>;

export function loadRecent(storage: StorageLike | null): RecentIds {
  const recent: RecentIds = { easy: [], medium: [], hard: [] };
  const read = readJson(storage, QUIZ_RECENT_KEY);
  if (read.kind !== "ok" || !isRecord(read.value)) return recent;
  for (const d of DIFFICULTIES) {
    const list = read.value[d];
    if (Array.isArray(list)) recent[d] = list.filter((x): x is string => typeof x === "string").slice(-RECENT_LIMIT);
  }
  return recent;
}

/** Remembers the questions of a new session so the next one prefers unseen questions. Old ids fall off, so no question is ever excluded for good. */
export function rememberQuestions(storage: StorageLike | null, difficulty: Difficulty, ids: readonly string[]): RecentIds {
  const recent = loadRecent(storage);
  recent[difficulty] = [...recent[difficulty].filter((id) => !ids.includes(id)), ...ids].slice(-RECENT_LIMIT);
  writeJson(storage, QUIZ_RECENT_KEY, recent);
  return recent;
}
