import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "../../utils/cn";

interface DictionaryPaginationProps {
  page: number;
  pageCount: number;
  onPage: (page: number) => void;
}

/** 1 … 4 5 [6] 7 8 … 40 */
export function pageList(page: number, pageCount: number): Array<number | "gap"> {
  if (pageCount <= 7) return Array.from({ length: pageCount }, (_, i) => i + 1);
  const pages = new Set([1, pageCount, page - 1, page, page + 1].filter((p) => p >= 1 && p <= pageCount));
  const sorted = [...pages].sort((a, b) => a - b);
  const out: Array<number | "gap"> = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1]! > 1) out.push("gap");
    out.push(p);
  });
  return out;
}

const btn = "inline-flex h-11 min-w-11 items-center justify-center rounded-full border-2 px-3 font-display text-sm font-bold transition-colors";

export function DictionaryPagination({ page, pageCount, onPage }: DictionaryPaginationProps) {
  if (pageCount <= 1) return null;
  return (
    <nav aria-label="Dictionary pages" className="flex flex-wrap items-center justify-center gap-2">
      <button type="button" className={cn(btn, "border-ink bg-white hover:bg-lavender disabled:opacity-40")} disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page">
        <ChevronLeft className="size-4" aria-hidden />
      </button>
      {pageList(page, pageCount).map((p, i) =>
        p === "gap" ? (
          <span key={`gap-${i}`} className="px-1 text-muted" aria-hidden>
            …
          </span>
        ) : (
          <button
            key={p}
            type="button"
            onClick={() => onPage(p)}
            aria-current={p === page ? "page" : undefined}
            aria-label={`Page ${p}`}
            className={cn(btn, p === page ? "border-ink bg-ink text-paper" : "border-transparent hover:border-ink")}
          >
            {p}
          </button>
        ),
      )}
      <button type="button" className={cn(btn, "border-ink bg-white hover:bg-lavender disabled:opacity-40")} disabled={page >= pageCount} onClick={() => onPage(page + 1)} aria-label="Next page">
        <ChevronRight className="size-4" aria-hidden />
      </button>
    </nav>
  );
}
