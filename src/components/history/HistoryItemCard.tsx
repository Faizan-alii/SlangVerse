import { ArrowUpRight, Trash2 } from "lucide-react";
import type { HistoryStatus, SearchHistoryItem } from "../../history";
import { Badge, type BadgeTone } from "../ui/Badge";
import { Button, ButtonLink } from "../ui/Button";

const STATUS_LABEL: Record<HistoryStatus, string> = { translated: "Translated", partial: "Partial", no_slang_found: "No slang found", failed: "Failed" };
const STATUS_TONE: Record<HistoryStatus, BadgeTone> = { translated: "mint", partial: "violet", no_slang_found: "neutral", failed: "coral" };

export function formatSearchTime(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

/** The Translator link that opens a previous search. `from=history` stops it being saved a second time. */
export function openHistoryHref(item: Pick<SearchHistoryItem, "originalText">): string {
  return `/translator?q=${encodeURIComponent(item.originalText)}&from=history`;
}

interface HistoryItemCardProps {
  item: SearchHistoryItem;
  onDelete: (id: string) => void;
}

export function HistoryItemCard({ item, onDelete }: HistoryItemCardProps) {
  return (
    <li data-history-id={item.id} className="min-w-0 rounded-2xl border-2 border-ink bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={STATUS_TONE[item.status]}>{STATUS_LABEL[item.status]}</Badge>
        <time dateTime={item.searchedAt} className="text-sm text-muted">
          {formatSearchTime(item.searchedAt)}
        </time>
      </div>
      <p className="mt-2 font-display text-xl leading-snug font-bold whitespace-pre-wrap [overflow-wrap:anywhere]" data-testid="history-original">
        {item.originalText}
      </p>
      {item.translatedText !== undefined ? (
        <p className="mt-1 text-base leading-snug text-ink/80 whitespace-pre-wrap [overflow-wrap:anywhere]" data-testid="history-translation">
          {item.translatedText}
        </p>
      ) : null}
      {item.detectedSlang.length > 0 ? (
        <ul aria-label="Detected slang" className="mt-3 flex flex-wrap gap-1.5">
          {item.detectedSlang.map((term) => (
            <li key={term} className="rounded-full border-2 border-ink bg-paper px-2.5 py-0.5 text-sm font-semibold [overflow-wrap:anywhere]">
              {term}
            </li>
          ))}
        </ul>
      ) : null}
      <div className="mt-4 flex flex-wrap gap-2">
        <ButtonLink to={openHistoryHref(item)} variant="outline" size="sm" icon={<ArrowUpRight className="size-4" aria-hidden />}>
          Open
        </ButtonLink>
        <Button variant="ghost" size="sm" onClick={() => onDelete(item.id)} aria-label={`Delete search: ${item.originalText.slice(0, 40)}`} icon={<Trash2 className="size-4" aria-hidden />}>
          Delete
        </Button>
      </div>
    </li>
  );
}
