import { useState } from "react";
import { PageHeader } from "../../components/layout/PageHeader";
import { QuizResults } from "../../components/quiz/QuizResults";
import { QuizRunner } from "../../components/quiz/QuizRunner";
import { QuizSetup } from "../../components/quiz/QuizSetup";
import { useDictionary } from "../../hooks/useDictionary";
import { useDocumentTitle } from "../../hooks/useDocumentTitle";
import { useQuestionBank } from "../../hooks/useQuestionBank";
import { useQuizSession } from "../../hooks/useQuizSession";
import type { SessionConfig } from "../../quiz";

export default function QuizPage() {
  useDocumentTitle("Quiz");
  const dictionary = useDictionary();
  const bank = useQuestionBank(dictionary.status === "ready" ? dictionary.dictionary : null);
  const quiz = useQuizSession(bank);
  const [reviewOpen, setReviewOpen] = useState(false);
  /** The setup the learner last used, kept when they return to the setup screen. */
  const [lastConfig, setLastConfig] = useState<SessionConfig | undefined>(undefined);

  const session = quiz.session;

  function start(config: SessionConfig) {
    setLastConfig(config);
    setReviewOpen(false);
    quiz.start(config);
  }

  return (
    <>
      <PageHeader surface="coral" title="Slang Quiz" description="Test what you know. Choose 10, 20 or 30 questions and a difficulty; every question comes from the SlangVerse dictionary." />

      <div className="container-page mt-6">
        <section aria-label="Quiz" className="flex min-h-[440px] flex-col rounded-panel border-2 border-ink bg-white p-5 sm:p-8">
          {dictionary.status === "error" ? (
            <p role="alert" className="text-coral-deep">
              The dictionary couldn't load: {dictionary.message}
            </p>
          ) : !bank || !quiz.ready ? (
            <p className="font-display text-xl font-bold text-ink/50" aria-busy="true">
              Preparing the question bank…
            </p>
          ) : session === null ? (
            <QuizSetup bank={bank} initial={lastConfig} notice={quiz.notice} onDismissNotice={quiz.clearNotice} onStart={start} />
          ) : session.status === "active" ? (
            <QuizRunner session={session} questions={quiz.publicQuestions} unanswered={quiz.unanswered} onAnswer={quiz.answer} onGo={quiz.goTo} onNext={quiz.next} onPrev={quiz.prev} onSubmit={quiz.submit} />
          ) : (
            <QuizResults
              session={session}
              questions={quiz.questions}
              reviewOpen={reviewOpen}
              onToggleReview={() => setReviewOpen((open) => !open)}
              onTryAgain={() => {
                setReviewOpen(false);
                quiz.restart();
              }}
              onNewQuiz={() => {
                setLastConfig(session.config);
                setReviewOpen(false);
                quiz.close();
              }}
              onHome={() => {
                setLastConfig(undefined);
                setReviewOpen(false);
                quiz.close();
              }}
            />
          )}
        </section>
      </div>
    </>
  );
}
