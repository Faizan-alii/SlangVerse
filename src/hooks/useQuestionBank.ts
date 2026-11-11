import { useEffect, useState } from "react";
import { getQuestionBank, type QuestionBank, type QuizEntry } from "../quiz";

/**
 * Builds the question bank for a dictionary once and caches it. The build takes a moment, so it runs after the first
 * paint and the page can say it is preparing questions instead of freezing.
 */
export function useQuestionBank(dictionary: { entries: readonly QuizEntry[] } | null): QuestionBank | null {
  const [bank, setBank] = useState<QuestionBank | null>(null);
  useEffect(() => {
    if (!dictionary) return;
    const timer = window.setTimeout(() => setBank(getQuestionBank(dictionary)), 0);
    return () => window.clearTimeout(timer);
  }, [dictionary]);
  return dictionary ? bank : null;
}
