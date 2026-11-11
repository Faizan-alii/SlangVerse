import { useId, useMemo, useState } from "react";
import { Search, Trash2, TriangleAlert } from "lucide-react";
import { PageHeader } from "../../components/layout/PageHeader";
import { HistoryEmptyState } from "../../components/history/HistoryEmptyState";
import { HistoryItemCard } from "../../components/history/HistoryItemCard";
import { Button } from "../../components/ui/Button";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { useDocumentTitle } from "../../hooks/useDocumentTitle";
import { useSearchHistory } from "../../hooks/useSearchHistory";
import { HISTORY_LIMIT, filterHistory } from "../../history";

export default function HistoryPage() {
  useDocumentTitle("Search history");
  const { items, persistProblem, remove, clear } = useSearchHistory();
  const [query, setQuery] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);
  const filterId = useId();
  const visible = useMemo(() => filterHistory(items, query), [items, query]);

  return (
    <>
      <PageHeader surface="lavender" title="Search history" description="Everything you have translated, newest first. It is saved in this browser only, and it stays after you refresh." />

      <div className="container-page mt-6">
        <section aria-label="Search history" className="rounded-panel border-2 border-ink bg-white p-5 sm:p-8">
          {persistProblem ? (
            <p role="alert" className="mb-4 flex items-start gap-2 rounded-2xl bg-coral/15 px-3.5 py-2.5 text-sm text-coral-deep">
              <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
              {persistProblem === "quota" ? "Your browser's storage is full, so new searches are kept only until you leave this page." : "Your browser blocked saving, so new searches are kept only until you leave this page."}
            </p>
          ) : null}

          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-0 flex-1 sm:max-w-sm">
              <label htmlFor={filterId} className="font-display text-sm font-bold">
                Filter your searches
              </label>
              <div className="relative mt-2">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" aria-hidden />
                <input id={filterId} type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search text, translation or slang" disabled={items.length === 0} className="w-full rounded-full border-2 border-ink bg-white py-2.5 pr-4 pl-10 text-base focus:outline-none disabled:opacity-50" />
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={() => setConfirmClear(true)} disabled={items.length === 0} icon={<Trash2 className="size-4" aria-hidden />}>
              Clear all
            </Button>
          </div>

          <p className="mt-3 text-sm text-muted" aria-live="polite" data-testid="history-count">
            {items.length === 0 ? "No saved searches." : query.trim() ? `${visible.length} of ${items.length} searches shown.` : `${items.length} ${items.length === 1 ? "search" : "searches"} saved.`} History keeps your latest {HISTORY_LIMIT}; searching the same text again updates its entry.
          </p>

          <div className="mt-4">
            {visible.length === 0 ? (
              <HistoryEmptyState filtered={items.length > 0} />
            ) : (
              <ul aria-label="Searches" className="flex flex-col gap-3">
                {visible.map((item) => (
                  <HistoryItemCard key={item.id} item={item} onDelete={remove} />
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      <ConfirmDialog
        open={confirmClear}
        title="Clear all search history?"
        confirmLabel="Clear all"
        tone="danger"
        onCancel={() => setConfirmClear(false)}
        onConfirm={() => {
          clear();
          setConfirmClear(false);
          setQuery("");
        }}
      >
        <p>
          This deletes all {items.length} saved {items.length === 1 ? "search" : "searches"} from this browser. It cannot be undone.
        </p>
      </ConfirmDialog>
    </>
  );
}
