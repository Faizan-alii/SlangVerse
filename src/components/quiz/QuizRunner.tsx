import { useState } from "react";
import { ArrowLeft, ArrowRight, Send } from "lucide-react";
import type { OptionId, PublicQuestion, QuizSession } from "../../quiz";
import { Button } from "../ui/Button";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import { QuizProgress } from "./QuizProgress";
import { QuizQuestionCard } from "./QuizQuestionCard";

interface QuizRunnerProps {
  session: QuizSession;
  questions: PublicQuestion[];
  unanswered: number;
  onAnswer: (questionId: string, optionId: OptionId) => void;
  onGo: (index: number) => void;
  onNext: () => void;
  onPrev: () => void;
  onSubmit: () => void;
}

/** The active quiz: one question at a time, navigation, and a confirmed submission. Answers are never revealed here. */
export function QuizRunner({ session, questions, unanswered, onAnswer, onGo, onNext, onPrev, onSubmit }: QuizRunnerProps) {
  const [confirming, setConfirming] = useState(false);
  const question = questions[session.currentIndex];
  if (!question) return null;
  const isLast = session.currentIndex === questions.length - 1;
  const firstUnanswered = questions.findIndex((q) => session.answers[q.id] === undefined);

  return (
    <div className="flex flex-1 flex-col gap-5">
      <QuizProgress total={questions.length} currentIndex={session.currentIndex} answered={questions.map((q) => session.answers[q.id] !== undefined)} onGo={onGo} />

      <QuizQuestionCard question={question} number={session.currentIndex + 1} total={questions.length} selected={session.answers[question.id]} onSelect={(optionId) => onAnswer(question.id, optionId)} />

      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
        <Button variant="outline" onClick={onPrev} disabled={session.currentIndex === 0} icon={<ArrowLeft className="size-4" aria-hidden />} className="flex-row-reverse">
          Previous
        </Button>
        <div className="flex flex-wrap gap-3">
          {!isLast ? (
            <Button variant="outline" onClick={onNext} icon={<ArrowRight className="size-4" aria-hidden />}>
              Next
            </Button>
          ) : null}
          <Button variant={isLast ? "primary" : "outline"} onClick={() => setConfirming(true)} icon={<Send className="size-4" aria-hidden />}>
            Submit Quiz
          </Button>
        </div>
      </div>

      <ConfirmDialog
        open={confirming}
        title="Submit your quiz?"
        confirmLabel={unanswered > 0 ? "Submit anyway" : "Submit"}
        cancelLabel="Keep answering"
        extra={unanswered > 0 && firstUnanswered >= 0 ? { label: "Review unanswered", onClick: () => (setConfirming(false), onGo(firstUnanswered)) } : undefined}
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false);
          onSubmit();
        }}
      >
        {unanswered > 0 ? (
          <p>
            You have <strong>{unanswered}</strong> unanswered {unanswered === 1 ? "question" : "questions"} out of {questions.length}. Unanswered questions score no points. Review them, or submit now.
          </p>
        ) : (
          <p>All {questions.length} questions are answered. After you submit, your answers are locked and the score is shown.</p>
        )}
      </ConfirmDialog>
    </div>
  );
}
