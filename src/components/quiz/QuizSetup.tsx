import { useMemo, useState } from "react";
import { Play, TriangleAlert } from "lucide-react";
import { DIFFICULTIES, QUESTION_COUNTS, startError, estimateMinutes, type Difficulty, type QuestionBank, type QuestionCount, type SessionConfig } from "../../quiz";
import { Button } from "../ui/Button";
import { cn } from "../../utils/cn";

const DIFFICULTY_INFO: Record<Difficulty, { label: string; description: string }> = {
  easy: { label: "Easy", description: "Everyday slang and common abbreviations: the words most people have met." },
  medium: { label: "Medium", description: "Slang from specific communities, plus meanings in context from real example sentences." },
  hard: { label: "Hard", description: "Regional and dated slang, longer phrases, look-alike expressions and meanings that depend on context." },
};

interface QuizSetupProps {
  bank: QuestionBank;
  initial?: SessionConfig;
  /** Why a saved quiz could not be restored, if that happened. */
  notice?: string | null;
  onDismissNotice?: () => void;
  onStart: (config: SessionConfig) => void;
}

/** The configuration screen. Nothing starts until the learner presses Start Quiz. */
export function QuizSetup({ bank, initial, notice, onDismissNotice, onStart }: QuizSetupProps) {
  const [count, setCount] = useState<QuestionCount>(initial?.count ?? 10);
  const [difficulty, setDifficulty] = useState<Difficulty>(initial?.difficulty ?? "easy");

  const counts = useMemo(() => Object.fromEntries(DIFFICULTIES.map((d) => [d, bank.byDifficulty[d].length])) as Record<Difficulty, number>, [bank]);
  const problem = startError(bank, { difficulty, count });
  const minutes = useMemo(() => {
    const pool = bank.byDifficulty[difficulty];
    if (pool.length === 0) return null;
    // Average question length of this difficulty, scaled to the chosen count.
    const average = estimateMinutes(pool) / pool.length;
    return Math.max(1, Math.round(average * count));
  }, [bank, difficulty, count]);

  return (
    <div className="flex flex-1 flex-col">
      <p className="font-display text-sm font-bold text-muted">Question bank built from the dictionary</p>
      <h2 className="mt-2 font-poster text-5xl leading-[0.9] tracking-wide sm:text-7xl">Are you chronically online?</h2>
      <p className="mt-3 max-w-xl text-lg text-muted">Pick how many questions and how hard. Every quiz is a fresh random set: no question appears twice in one quiz.</p>

      {notice ? (
        <p role="status" className="mt-4 flex items-start gap-2 rounded-2xl bg-lavender px-3.5 py-2.5 text-sm">
          <span className="flex-1">{notice}</span>
          {onDismissNotice ? (
            <button type="button" onClick={onDismissNotice} className="font-semibold underline underline-offset-4">
              Dismiss
            </button>
          ) : null}
        </p>
      ) : null}

      <fieldset className="mt-6">
        <legend className="font-display text-sm font-bold">Number of questions</legend>
        <div role="radiogroup" aria-label="Number of questions" className="mt-2 flex flex-wrap gap-2">
          {QUESTION_COUNTS.map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={count === n}
              onClick={() => setCount(n)}
              className={cn("h-11 rounded-full border-2 border-ink px-5 font-display text-base font-bold transition-colors", count === n ? "bg-ink text-paper" : "bg-white hover:bg-lavender")}
            >
              {n} Questions
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="mt-6">
        <legend className="font-display text-sm font-bold">Difficulty</legend>
        <div role="radiogroup" aria-label="Difficulty" className="mt-2 grid gap-2.5 md:grid-cols-3">
          {DIFFICULTIES.map((d) => (
            <button
              key={d}
              type="button"
              role="radio"
              aria-checked={difficulty === d}
              onClick={() => setDifficulty(d)}
              className={cn("min-w-0 rounded-2xl border-2 border-ink px-4 py-3 text-left transition-colors", difficulty === d ? "bg-violet" : "bg-white hover:bg-lavender")}
            >
              <span className="block font-display text-lg font-bold">{DIFFICULTY_INFO[d].label}</span>
              <span className="mt-1 block text-sm leading-snug text-ink/80">{DIFFICULTY_INFO[d].description}</span>
              <span className="mt-2 block text-xs font-semibold text-ink/70">{counts[d].toLocaleString("en-US")} questions available</span>
            </button>
          ))}
        </div>
      </fieldset>

      <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-1 text-sm" aria-live="polite">
        <p>
          <span className="text-muted">Available questions: </span>
          <span className="font-display font-bold tabular-nums" data-testid="available-count">
            {counts[difficulty].toLocaleString("en-US")}
          </span>
        </p>
        {minutes !== null ? (
          <p>
            <span className="text-muted">Estimated time: </span>
            <span className="font-display font-bold">about {minutes} min</span>
            <span className="text-muted"> (reading time plus a few seconds per answer)</span>
          </p>
        ) : null}
      </div>

      {problem ? (
        <p role="alert" className="mt-3 flex items-start gap-2 rounded-2xl bg-coral/15 px-3.5 py-2.5 text-sm text-coral-deep">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          {problem.message}
        </p>
      ) : null}

      <Button size="lg" className="mt-6 self-start" disabled={problem !== null} onClick={() => onStart({ difficulty, count })} icon={<Play className="size-5" aria-hidden />}>
        Start Quiz
      </Button>
    </div>
  );
}

export { DIFFICULTY_INFO };
