import { useId } from "react";
import { getCategory } from "../../data/slang/slang.categories";
import type { OptionId, PublicQuestion, QuestionType } from "../../quiz";
import { Badge } from "../ui/Badge";
import { cn } from "../../utils/cn";
import { DIFFICULTY_INFO } from "./QuizSetup";

export const TYPE_LABEL: Record<QuestionType, string> = {
  meaning: "Meaning",
  recognition: "Which expression",
  context: "In context",
  abbreviation: "Abbreviation",
  distinction: "Look-alikes",
};

interface QuizQuestionCardProps {
  question: PublicQuestion;
  number: number;
  total: number;
  selected: OptionId | undefined;
  onSelect: (optionId: OptionId) => void;
}

/** One question with its four options. It receives the question WITHOUT its answer key. */
export function QuizQuestionCard({ question, number, total, selected, onSelect }: QuizQuestionCardProps) {
  const textId = useId();
  return (
    <div role="group" aria-labelledby={textId} className="min-w-0" data-question-id={question.id}>
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-display text-sm font-bold">
          Question {number} of {total}
        </p>
        <Badge tone="violet">Difficulty: {DIFFICULTY_INFO[question.difficulty].label}</Badge>
        <Badge tone="neutral">Category: {getCategory(question.category).label}</Badge>
        <Badge tone="neutral">{TYPE_LABEL[question.questionType]}</Badge>
      </div>

      <p id={textId} className="mt-5 text-2xl leading-snug font-bold [overflow-wrap:anywhere] sm:text-3xl" data-testid="question-text">
        {question.question}
      </p>

      <div role="radiogroup" aria-label={`Answers for question ${number}`} className="mt-5 grid gap-3 sm:grid-cols-2">
        {question.options.map((option, i) => {
          const checked = selected === option.id;
          return (
            <label
              key={option.id}
              className={cn(
                "flex min-w-0 cursor-pointer items-center gap-3 rounded-2xl border-2 border-ink px-4 py-3.5 text-left font-display text-base font-semibold transition-[background-color,transform] duration-200 focus-within:outline-3 focus-within:outline-violet sm:text-lg",
                checked ? "bg-violet" : "bg-white hover:-translate-y-0.5 hover:bg-lavender",
              )}
            >
              <input type="radio" name={`q-${question.id}`} value={option.id} checked={checked} onChange={() => onSelect(option.id)} className="sr-only" />
              <span aria-hidden className={cn("flex size-8 shrink-0 items-center justify-center rounded-full border-2 border-ink text-sm font-bold", checked ? "bg-ink text-paper" : "bg-white")}>
                {"ABCD"[i]}
              </span>
              <span className="min-w-0 [overflow-wrap:anywhere]">{option.text}</span>
            </label>
          );
        })}
      </div>
    </div>
  );
}
