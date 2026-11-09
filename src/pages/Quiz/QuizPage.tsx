import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Check, Play, RotateCcw, Trophy, X } from "lucide-react";
import { PageHeader } from "../../components/layout/PageHeader";
import { Button } from "../../components/ui/Button";
import { PreviewNotice } from "../../components/ui/PreviewNotice";
import { quizSamples } from "../../data/quizSamples";
import { useDocumentTitle } from "../../hooks/useDocumentTitle";
import { cn } from "../../utils/cn";
import type { QuizQuestion } from "../../types/slang";

type Stage = { kind: "intro" } | { kind: "question"; index: number; picked: number | null } | { kind: "done" };

export default function QuizPage() {
  useDocumentTitle("Quiz");
  const [stage, setStage] = useState<Stage>({ kind: "intro" });

  return (
    <>
      <PageHeader surface="coral" title="Slang Quiz" description="Think you're fluent? Three quick questions to warm up. Full quizzes with scoring come in a later phase." />

      <div className="container-page mt-6 grid gap-4 lg:grid-cols-[1fr_320px]">
        <section aria-label="Quiz" className="min-h-[440px] rounded-panel border-2 border-ink bg-white p-5 sm:p-8">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={stage.kind === "question" ? `q-${stage.index}` : stage.kind}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              className="flex h-full flex-col"
            >
              {stage.kind === "intro" ? <QuizIntro onStart={() => setStage({ kind: "question", index: 0, picked: null })} /> : null}

              {stage.kind === "question" ? (
                <QuestionCard
                  question={quizSamples[stage.index]!}
                  number={stage.index + 1}
                  total={quizSamples.length}
                  picked={stage.picked}
                  onPick={(option) => setStage({ ...stage, picked: option })}
                  onNext={() =>
                    setStage(stage.index + 1 < quizSamples.length ? { kind: "question", index: stage.index + 1, picked: null } : { kind: "done" })
                  }
                />
              ) : null}

              {stage.kind === "done" ? (
                <div className="flex flex-1 flex-col items-start justify-center">
                  <h2 className="font-poster text-6xl leading-none tracking-wide sm:text-7xl">That's the sample set.</h2>
                  <p className="mt-4 max-w-md text-lg text-muted">More questions, scoring and streaks unlock when the quiz engine ships.</p>
                  <Button variant="outline" className="mt-8" onClick={() => setStage({ kind: "intro" })} icon={<RotateCcw className="size-4" aria-hidden />}>
                    Start over
                  </Button>
                </div>
              ) : null}
            </motion.div>
          </AnimatePresence>
        </section>

        <aside aria-label="Score" className="flex flex-col rounded-panel border-2 border-ink bg-mint p-6">
          <Trophy className="size-7" aria-hidden />
          <p className="mt-4 font-display text-sm font-bold">Your score</p>
          <p className="font-poster text-7xl leading-none tracking-wide text-ink/30">— / —</p>
          <PreviewNotice className="mt-auto bg-white/50">Score tracking is a placeholder in Phase 01.</PreviewNotice>
        </aside>
      </div>
    </>
  );
}

function QuizIntro({ onStart }: { onStart: () => void }) {
  return (
    <div className="flex flex-1 flex-col items-start justify-center">
      <p className="font-display text-sm font-bold text-muted">{quizSamples.length} questions · about a minute</p>
      <h2 className="mt-3 font-poster text-6xl leading-[0.9] tracking-wide sm:text-8xl">Are you chronically online?</h2>
      <p className="mt-4 max-w-md text-lg text-muted">Pick the meaning that fits. You'll see the answer right away.</p>
      <Button size="lg" className="mt-8" onClick={onStart} icon={<Play className="size-5" aria-hidden />}>
        Start quiz
      </Button>
    </div>
  );
}

interface QuestionCardProps {
  question: QuizQuestion;
  number: number;
  total: number;
  picked: number | null;
  onPick: (index: number) => void;
  onNext: () => void;
}

function QuestionCard({ question, number, total, picked, onPick, onNext }: QuestionCardProps) {
  const answered = picked !== null;
  const letters = ["A", "B", "C", "D"];

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex items-center gap-3">
        <p className="font-display text-sm font-bold">
          Question {number} of {total}
        </p>
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-line" aria-hidden>
          <motion.div className="h-full rounded-full bg-violet" initial={false} animate={{ width: `${(number / total) * 100}%` }} />
        </div>
      </div>

      <h2 className="mt-6 text-2xl leading-snug font-bold sm:text-3xl">{question.prompt}</h2>

      <ul className="mt-6 grid gap-3 sm:grid-cols-2">
        {question.options.map((option, i) => {
          const isAnswer = i === question.answerIndex;
          const isPicked = i === picked;
          return (
            <li key={option}>
              <button
                type="button"
                disabled={answered}
                onClick={() => onPick(i)}
                aria-pressed={isPicked}
                className={cn(
                  "flex w-full items-center gap-3 rounded-2xl border-2 border-ink px-4 py-3.5 text-left font-display text-lg font-semibold transition-[background-color,transform,box-shadow] duration-200",
                  !answered && "bg-white hover:-translate-y-0.5 hover:bg-lavender hover:shadow-sticker-sm",
                  answered && isAnswer && "bg-mint",
                  answered && isPicked && !isAnswer && "bg-coral",
                  answered && !isAnswer && !isPicked && "bg-white opacity-50",
                )}
              >
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-white text-sm font-bold">
                  {answered && isAnswer ? <Check className="size-4" aria-hidden /> : answered && isPicked ? <X className="size-4" aria-hidden /> : letters[i]}
                </span>
                {option}
              </button>
            </li>
          );
        })}
      </ul>

      <div className="mt-auto pt-6" aria-live="polite">
        {answered ? (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-muted">
              <span className="font-semibold text-ink">{picked === question.answerIndex ? "Correct. " : "Not quite. "}</span>
              {question.explanation}
            </p>
            <Button onClick={onNext} icon={<ArrowRight className="size-4" aria-hidden />}>
              {number < total ? "Next" : "Finish"}
            </Button>
          </motion.div>
        ) : null}
      </div>
    </div>
  );
}
