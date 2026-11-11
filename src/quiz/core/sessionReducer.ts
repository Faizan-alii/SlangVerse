/**
 * The quiz session as a pure reducer. State is just the current session (or none, meaning the setup screen).
 *
 *   START    begin a session produced by the generator (the questions are already fixed)
 *   ANSWER   choose or change the answer of one question of this session; ignored once submitted
 *   GO / NEXT / PREV   move between questions; the questions never change
 *   SUBMIT   score once; a second SUBMIT does nothing, so a score can never be calculated twice
 *   CLOSE    leave the finished quiz (back to setup)
 * Nothing here is random and nothing here reads the answer key except SUBMIT, which scores through `scoreSession`.
 */
import { OPTION_IDS, type OptionId, type QuestionBank, type QuizSession } from "../types.ts";
import { scoreSession } from "./scoring.ts";

export type QuizAction =
  | { type: "START"; session: QuizSession }
  | { type: "ANSWER"; questionId: string; optionId: OptionId }
  | { type: "GO"; index: number }
  | { type: "NEXT" }
  | { type: "PREV" }
  | { type: "SUBMIT"; bank: Pick<QuestionBank, "byId">; at: string }
  | { type: "CLOSE" };

export type QuizState = QuizSession | null;

const clamp = (value: number, max: number) => Math.min(Math.max(0, Math.trunc(value)), max);

export function unansweredCount(session: Pick<QuizSession, "questionIds" | "answers">): number {
  return session.questionIds.filter((id) => session.answers[id] === undefined).length;
}

export function quizReducer(state: QuizState, action: QuizAction): QuizState {
  if (action.type === "START") return action.session;
  if (state === null) return state;

  switch (action.type) {
    case "ANSWER": {
      if (state.status !== "active") return state;
      if (!state.questionIds.includes(action.questionId) || !OPTION_IDS.includes(action.optionId)) return state;
      if (state.answers[action.questionId] === action.optionId) return state;
      return { ...state, answers: { ...state.answers, [action.questionId]: action.optionId } };
    }
    case "GO":
    case "NEXT":
    case "PREV": {
      const last = state.questionIds.length - 1;
      const target = action.type === "GO" ? action.index : action.type === "NEXT" ? state.currentIndex + 1 : state.currentIndex - 1;
      const next = clamp(target, last);
      return next === state.currentIndex ? state : { ...state, currentIndex: next };
    }
    case "SUBMIT": {
      if (state.status === "submitted") return state;
      const result = scoreSession(action.bank, state, action.at);
      return { ...state, status: "submitted", submittedAt: action.at, result };
    }
    case "CLOSE":
      return null;
  }
}
