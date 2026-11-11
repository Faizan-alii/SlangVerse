import { Check, Eye, EyeOff, RotateCcw, Shuffle, Home, X, Minus } from "lucide-react";
import { getCategory } from "../../data/slang/slang.categories";
import { GRADE_MESSAGE, type QuizQuestion, type QuizSession } from "../../quiz";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { cn } from "../../utils/cn";
import { DIFFICULTY_INFO } from "./QuizSetup";

export function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

interface QuizResultsProps {
  session: QuizSession;
  questions: QuizQuestion[];
  reviewOpen: boolean;
  onToggleReview: () => void;
  onTryAgain: () => void;
  onNewQuiz: () => void;
  onHome: () => void;
}

/** The final score, taken from the result computed once at submission. */
export function QuizResults({ session, questions, reviewOpen, onToggleReview, onTryAgain, onNewQuiz, onHome }: QuizResultsProps) {
  const result = session.result;
  if (!result) return null;
  return (
    <div className="flex flex-1 flex-col">
      <p className="font-display text-sm font-bold text-muted">Quiz completed</p>
      <h2 className="mt-2 font-poster text-6xl leading-none tracking-wide sm:text-8xl" data-testid="score">
        {result.correct} / {result.total}
      </h2>
      <p className="mt-2 font-display text-2xl font-bold" data-testid="percentage">
        Accuracy: {result.percentage}%
      </p>
      <p className="mt-2 max-w-xl text-lg text-muted" data-testid="grade-message">
        {GRADE_MESSAGE[result.grade]}
      </p>

      <dl className="mt-6 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3 lg:grid-cols-6" aria-label="Quiz summary">
        <Stat label="Total" value={String(result.total)} />
        <Stat label="Correct" value={String(result.correct)} />
        <Stat label="Incorrect" value={String(result.incorrect)} />
        <Stat label="Unanswered" value={String(result.unanswered)} />
        <Stat label="Difficulty" value={DIFFICULTY_INFO[session.config.difficulty].label} />
        <Stat label="Time" value={formatDuration(result.secondsTaken)} />
      </dl>

      <div className="mt-6 flex flex-wrap gap-3">
        <Button variant="primary" onClick={onToggleReview} aria-expanded={reviewOpen} icon={reviewOpen ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}>
          {reviewOpen ? "Hide Review" : "Review Answers"}
        </Button>
        <Button variant="outline" onClick={onTryAgain} icon={<RotateCcw className="size-4" aria-hidden />}>
          Try Again
        </Button>
        <Button variant="outline" onClick={onNewQuiz} icon={<Shuffle className="size-4" aria-hidden />}>
          New Quiz
        </Button>
        <Button variant="ghost" onClick={onHome} icon={<Home className="size-4" aria-hidden />}>
          Back to Quiz Home
        </Button>
      </div>

      {reviewOpen ? <AnswerReview session={session} questions={questions} /> : null}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-paper px-3 py-2.5">
      <dt className="text-muted">{label}</dt>
      <dd className="font-display text-lg font-bold tabular-nums">{value}</dd>
    </div>
  );
}

/** Every question with the learner's answer, the correct answer and the explanation. */
export function AnswerReview({ session, questions }: { session: QuizSession; questions: QuizQuestion[] }) {
  const outcomes = new Map(session.result?.outcomes.map((o) => [o.questionId, o]) ?? []);
  return (
    <section aria-label="Answer review" className="mt-8">
      <h3 className="font-display text-xl font-bold">Review</h3>
      <ol className="mt-3 flex flex-col gap-4">
        {questions.map((q, index) => {
          const outcome = outcomes.get(q.id);
          const selected = q.options.find((o) => o.id === outcome?.selectedOptionId);
          const correct = q.options.find((o) => o.id === q.correctOptionId)!;
          const state = outcome?.isCorrect ? "correct" : selected ? "incorrect" : "unanswered";
          return (
            <li key={q.id} data-question-id={q.id} data-state={state} className={cn("min-w-0 rounded-2xl border-2 border-ink p-4", state === "correct" ? "bg-mint-pale" : state === "incorrect" ? "bg-coral/10" : "bg-paper")}>
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-display text-sm font-bold">Question {index + 1}</p>
                <Badge tone={state === "correct" ? "mint" : state === "incorrect" ? "coral" : "neutral"}>
                  {state === "correct" ? <Check className="size-3.5" aria-hidden /> : state === "incorrect" ? <X className="size-3.5" aria-hidden /> : <Minus className="size-3.5" aria-hidden />}
                  {state === "correct" ? "Correct" : state === "incorrect" ? "Incorrect" : "Not answered"}
                </Badge>
                <Badge tone="neutral">{getCategory(q.category).label}</Badge>
              </div>
              <p className="mt-2 text-lg font-bold [overflow-wrap:anywhere]">{q.question}</p>
              <p className="mt-2 text-sm">
                <span className="text-muted">Your answer: </span>
                <span className="font-semibold" data-testid="your-answer">
                  {selected ? selected.text : "none"}
                </span>
              </p>
              <p className="text-sm">
                <span className="text-muted">Correct answer: </span>
                <span className="font-semibold" data-testid="correct-answer">
                  {correct.text}
                </span>
              </p>
              <p className="mt-2 text-sm leading-relaxed text-ink/80 [overflow-wrap:anywhere]">{q.explanation}</p>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
