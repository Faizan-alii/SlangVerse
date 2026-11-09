import { Quote } from "lucide-react";
import type { SlangCategory, SlangEntry } from "../../types/slang";
import { Badge, type BadgeTone } from "../ui/Badge";
import { cn } from "../../utils/cn";

/** Categories share three tones so the grid never turns into a rainbow. */
const categoryTone: Record<SlangCategory, BadgeTone> = {
  Compliment: "mint",
  Agreement: "mint",
  Vibe: "violet",
  Relationship: "violet",
  Judgement: "coral",
  Reaction: "coral",
};

interface SlangCardProps {
  entry: SlangEntry;
  className?: string;
}

export function SlangCard({ entry, className }: SlangCardProps) {
  return (
    <article
      className={cn(
        "group flex h-full flex-col rounded-card border-2 border-ink bg-white p-5",
        "transition-[transform,box-shadow] duration-300 ease-snap hover:-translate-y-1 hover:shadow-sticker",
        className,
      )}
    >
      <div className="flex flex-wrap-reverse items-start justify-between gap-x-3 gap-y-2">
        <h3 className="min-w-0 font-poster text-[2.25rem] leading-none tracking-wide [overflow-wrap:anywhere] sm:text-[2.6rem]">{entry.term}</h3>
        <Badge tone={categoryTone[entry.category]}>{entry.category}</Badge>
      </div>
      <p className="mt-2 font-display text-lg font-semibold leading-snug">{entry.meaning}</p>
      <p className="mt-auto flex gap-2 pt-5 text-sm leading-relaxed text-muted">
        <Quote className="mt-0.5 size-4 shrink-0 text-violet" aria-hidden />
        <span>{entry.example}</span>
      </p>
    </article>
  );
}
