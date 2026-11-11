import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { clearSession, generateSession, loadRecent, loadSession, quizReducer, rememberQuestions, saveSession, toPublicQuestion, unansweredCount, type OptionId, type PublicQuestion, type QuestionBank, type QuizQuestion, type QuizSession, type SessionConfig, type StartError } from "../quiz";
import { getBrowserStorage, type StorageLike } from "../storage/safeStorage";

/**
 * The quiz session for the Quiz page. All rules live in `src/quiz`; this hook only connects them to React and to
 * localStorage. The questions are chosen once, in `start`, and never again while the session exists: the session
 * holds the chosen ids, and a refresh restores that same session from storage instead of generating a new one.
 */
export function useQuizSession(bank: QuestionBank | null, storage: StorageLike | null = getBrowserStorage()) {
  const [session, dispatch] = useReducer(quizReducer, null);
  const [loaded, setLoaded] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<StartError | null>(null);
  const loadedFor = useRef<string | null>(null);

  // Restore the saved session once, when the bank becomes available.
  useEffect(() => {
    if (!bank || loadedFor.current === bank.version) return;
    loadedFor.current = bank.version;
    const outcome = loadSession(storage, bank);
    if (outcome.kind === "restored") dispatch({ type: "START", session: outcome.session });
    else if (outcome.kind === "discarded") {
      clearSession(storage);
      setNotice(`Your saved quiz could not be restored (${outcome.reason}). Start a new one.`);
    }
    setLoaded(true);
  }, [bank, storage]);

  // Persist every change after the first load (so loading never wipes a saved quiz).
  useEffect(() => {
    if (!loaded) return;
    if (session === null) clearSession(storage);
    else saveSession(storage, session);
  }, [session, loaded, storage]);

  const start = useCallback(
    (config: SessionConfig): boolean => {
      if (!bank) return false;
      const result = generateSession(bank, config, { recentIds: loadRecent(storage)[config.difficulty] });
      if (!result.ok) {
        setError(result.error);
        return false;
      }
      rememberQuestions(storage, config.difficulty, result.session.questionIds);
      setError(null);
      setNotice(null);
      dispatch({ type: "START", session: result.session });
      return true;
    },
    [bank, storage],
  );

  const answer = useCallback((questionId: string, optionId: OptionId) => dispatch({ type: "ANSWER", questionId, optionId }), []);
  const goTo = useCallback((index: number) => dispatch({ type: "GO", index }), []);
  const next = useCallback(() => dispatch({ type: "NEXT" }), []);
  const prev = useCallback(() => dispatch({ type: "PREV" }), []);
  const submit = useCallback(() => {
    if (bank) dispatch({ type: "SUBMIT", bank, at: new Date().toISOString() });
  }, [bank]);
  /** A fresh quiz with the same count and difficulty (new random questions, preferring ones not seen recently). */
  const restart = useCallback((): boolean => (session ? start(session.config) : false), [session, start]);
  const close = useCallback(() => {
    setError(null);
    dispatch({ type: "CLOSE" });
  }, []);
  const clearNotice = useCallback(() => setNotice(null), []);

  const questions: QuizQuestion[] = useMemo(() => (bank && session ? session.questionIds.map((id) => bank.byId.get(id)!).filter(Boolean) : []), [bank, session?.questionIds]);
  /** What the learner may see while answering: no answer key. */
  const publicQuestions: PublicQuestion[] = useMemo(() => questions.map(toPublicQuestion), [questions]);

  return {
    ready: bank !== null && loaded,
    session: session as QuizSession | null,
    questions,
    publicQuestions,
    unanswered: session ? unansweredCount(session) : 0,
    notice,
    error,
    start,
    answer,
    goTo,
    next,
    prev,
    submit,
    restart,
    close,
    clearNotice,
  };
}
