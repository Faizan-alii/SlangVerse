import { memo } from "react";
import { Link, useLocation } from "react-router";
import { ArrowUpRight, ShieldAlert } from "lucide-react";
import type { SlangEntry } from "../../data/slang/slang.types";
import { getCategory } from "../../data/slang/slang.categories";
import { MATURE_LEVELS } from "../../services/slang/slangFilters";
import { Badge } from "../ui/Badge";
import { categoryTone, OFFENSIVENESS_LABELS } from "./dictionaryLabels";
import { cn } from "../../utils/cn";

interface DictionaryCardProps {
  entry: SlangEntry;
}

/** Same visual language as the home SlangCard; the whole card links to the entry's detail page. */
export const DictionaryCard = memo(function DictionaryCard({ entry }: DictionaryCardProps) {
  const location = useLocation();
  const mature = MATURE_LEVELS.has(entry.offensiveness);
  const hideMeaning = entry.offensiveness === "offensive";
  const place = entry.region.filter((r) => r !== "Global")[0] ?? entry.platform[0];

  return (
    <Link
      to={`/dictionary/${entry.id}`}
      state={{ from: location.search }}
      className={cn(
        "group flex h-full flex-col rounded-card border-2 border-ink bg-white p-5",
        "transition-[transform,box-shadow] duration-300 ease-snap hover:-translate-y-1 hover:shadow-sticker focus-visible:shadow-sticker",
      )}
    >
      <div className="flex flex-wrap-reverse items-start justify-between gap-x-3 gap-y-2">
        <h3 className="min-w-0 font-poster text-[2.1rem] leading-none tracking-wide [overflow-wrap:anywhere] sm:text-[2.4rem]">{entry.term}</h3>
        <Badge tone={categoryTone(entry.category)}>{getCategory(entry.category).label}</Badge>
      </div>

      {hideMeaning ? (
        <p className="mt-2 text-sm text-muted">Offensive term. Open for meaning and context.</p>
      ) : (
        <p className="mt-2 font-display text-base leading-snug font-semibold sm:text-lg">{entry.meaning}</p>
      )}

      <div className="mt-auto flex flex-wrap items-center gap-2 pt-4">
        {mature ? (
          <Badge tone="coral">
            <ShieldAlert className="size-3.5" aria-hidden />
            {OFFENSIVENESS_LABELS[entry.offensiveness]}
          </Badge>
        ) : null}
        {place ? <Badge tone="neutral">{place}</Badge> : null}
        {entry.senses.length > 1 ? <Badge tone="neutral">{entry.senses.length} meanings</Badge> : null}
        <ArrowUpRight className="ml-auto size-5 text-muted transition-colors group-hover:text-ink" aria-hidden />
      </div>
    </Link>
  );
});
