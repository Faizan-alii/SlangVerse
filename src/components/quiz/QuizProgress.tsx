import { cn } from "../../utils/cn";

interface QuizProgressProps {
  total: number;
  /** Zero-based index of the question being shown. */
  currentIndex: number;
  /** Which question ids are answered, in question order. */
  answered: boolean[];
  onGo: (index: number) => void;
}

/** A progress bar and a numbered navigator that shows which questions are answered. */
export function QuizProgress({ total, currentIndex, answered, onGo }: QuizProgressProps) {
  const answeredCount = answered.filter(Boolean).length;
  const percent = total === 0 ? 0 : Math.round(((currentIndex + 1) / total) * 100);
  return (
    <div>
      <div className="flex items-center gap-3">
        <div role="progressbar" aria-label="Quiz progress" aria-valuemin={1} aria-valuemax={total} aria-valuenow={currentIndex + 1} aria-valuetext={`Question ${currentIndex + 1} of ${total}`} className="h-2.5 flex-1 overflow-hidden rounded-full bg-line">
          <div className="h-full rounded-full bg-violet transition-[width] duration-300" style={{ width: `${percent}%` }} data-testid="progress-fill" />
        </div>
        <p className="text-sm tabular-nums text-muted" data-testid="answered-count">
          {answeredCount} of {total} answered
        </p>
      </div>
      <ol aria-label="Question navigator" className="mt-3 flex flex-wrap gap-1.5">
        {answered.map((isAnswered, i) => (
          <li key={i}>
            <button
              type="button"
              onClick={() => onGo(i)}
              aria-current={i === currentIndex ? "step" : undefined}
              aria-label={`Question ${i + 1}, ${isAnswered ? "answered" : "not answered"}${i === currentIndex ? ", current" : ""}`}
              className={cn(
                "size-9 rounded-full border-2 border-ink text-sm font-bold tabular-nums transition-colors",
                i === currentIndex ? "bg-ink text-paper" : isAnswered ? "bg-mint" : "bg-white hover:bg-lavender",
              )}
            >
              {i + 1}
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}
