import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { AlertTriangle, RotateCcw, SearchX } from "lucide-react";
import { PageHeader } from "../../components/layout/PageHeader";
import { Button } from "../../components/ui/Button";
import { DictionarySearch } from "../../components/dictionary/DictionarySearch";
import { CategoryFilter } from "../../components/dictionary/CategoryFilter";
import { DictionaryCard } from "../../components/dictionary/DictionaryCard";
import { DictionaryPagination } from "../../components/dictionary/DictionaryPagination";
import { SORT_LABELS } from "../../components/dictionary/dictionaryLabels";
import { useDictionary } from "../../hooks/useDictionary";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import { useDocumentTitle } from "../../hooks/useDocumentTitle";
import { CATEGORY_IDS } from "../../data/slang/slang.categories";
import type { CategoryId } from "../../data/slang/slang.types";
import { availableSorts, DEFAULT_QUERY, queryDictionary, type DictionaryQuery, type SortKey } from "../../services/slang/slangFilters";
import { normalizeText } from "../../services/slang/slangNormalizer";
import type { Dictionary } from "../../services/slang/slangRepository";

const SORT_KEYS: ReadonlySet<string> = new Set(Object.keys(SORT_LABELS));

/** Reads the dictionary query from the URL so results are shareable and survive back-navigation. */
function readQuery(params: URLSearchParams): DictionaryQuery {
  const categories = (params.get("cat") ?? "").split(",").filter((c): c is CategoryId => CATEGORY_IDS.has(c as CategoryId));
  const sort = params.get("sort") ?? "";
  return {
    ...DEFAULT_QUERY,
    text: params.get("q") ?? "",
    categories,
    region: params.get("region") ?? "",
    hideMature: params.get("mature") === "hide",
    sort: SORT_KEYS.has(sort) ? (sort as SortKey) : DEFAULT_QUERY.sort,
    page: Number(params.get("page")) || 1,
  };
}

export default function DictionaryPage() {
  useDocumentTitle("Dictionary");
  const state = useDictionary();
  const total = state.status === "ready" ? state.dictionary.entries.length : null;
  const categoryCount = state.status === "ready" ? state.dictionary.categories.length : null;

  return (
    <>
      <PageHeader
        surface="coral"
        title="Dictionary"
        description={
          total !== null
            ? `${total.toLocaleString()} slang terms across ${categoryCount} categories. Search by word, meaning, abbreviation or spelling.`
            : "Search internet slang by word, meaning, abbreviation or spelling."
        }
      />
      <section aria-label="Slang dictionary" className="container-page mt-8">
        {state.status === "loading" ? <LoadingState /> : null}
        {state.status === "error" ? <ErrorState message={state.message} onRetry={state.retry} /> : null}
        {state.status === "ready" ? (
          state.dictionary.entries.length === 0 ? (
            <ErrorState message="The dictionary has no valid entries. Run 'npm run validate:dictionary' to see why." />
          ) : (
            <DictionaryBrowser dictionary={state.dictionary} />
          )
        ) : null}
      </section>
    </>
  );
}

function DictionaryBrowser({ dictionary }: { dictionary: Dictionary }) {
  const [params, setParams] = useSearchParams();
  const query = readQuery(params);
  const [input, setInput] = useState(query.text);
  const debouncedInput = useDebouncedValue(input, 200);
  const resultsRef = useRef<HTMLDivElement>(null);

  const update = (changes: Record<string, string | null>, resetPage = true) => {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        for (const [key, value] of Object.entries(changes)) {
          if (value) next.set(key, value);
          else next.delete(key);
        }
        if (resetPage) next.delete("page");
        return next;
      },
      { replace: true },
    );
  };

  // Push the debounced search text into the URL.
  useEffect(() => {
    if (debouncedInput !== (params.get("q") ?? "")) update({ q: debouncedInput.trim() ? debouncedInput : null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedInput]);

  const result = useMemo(() => queryDictionary(dictionary, query), [dictionary, params.toString()]); // eslint-disable-line react-hooks/exhaustive-deps
  const hasText = query.text.trim().length > 0;
  const sorts = availableSorts(dictionary, hasText);
  const invalidHint = input.trim() && !normalizeText(input) ? "Searches need at least one letter or number." : undefined;
  const filtersActive = hasText || query.categories.length > 0 || query.region !== "" || query.hideMature;

  const toggleCategory = (id: CategoryId) => {
    const set = new Set(query.categories);
    if (set.has(id)) set.delete(id);
    else set.add(id);
    update({ cat: set.size ? [...set].join(",") : null });
  };

  const clearAll = () => {
    setInput("");
    setParams(new URLSearchParams(), { replace: true });
  };

  const goToPage = (page: number) => {
    update({ page: page > 1 ? String(page) : null }, false);
    resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="flex flex-col gap-5">
      <DictionarySearch value={input} onChange={setInput} hint={invalidHint} />

      <CategoryFilter facets={result.facets} selected={query.categories} onToggle={toggleCategory} onClear={() => update({ cat: null })} />

      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <label className="flex items-center gap-2 text-sm font-medium">
          <span className="text-muted">Sort</span>
          <select
            value={result.sort}
            onChange={(e) => update({ sort: e.target.value === DEFAULT_QUERY.sort ? null : e.target.value })}
            className="h-10 rounded-full border-2 border-ink bg-white px-3 font-display text-sm font-bold focus:outline-none focus-visible:shadow-sticker-sm"
          >
            {sorts.map((s) => (
              <option key={s} value={s}>
                {SORT_LABELS[s]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm font-medium">
          <span className="text-muted">Region</span>
          <select
            value={query.region}
            onChange={(e) => update({ region: e.target.value || null })}
            className="h-10 max-w-48 rounded-full border-2 border-ink bg-white px-3 font-display text-sm font-bold focus:outline-none focus-visible:shadow-sticker-sm"
          >
            <option value="">Any region</option>
            {dictionary.regions.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </label>
        <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            checked={query.hideMature}
            onChange={(e) => update({ mature: e.target.checked ? "hide" : null })}
            className="size-5 accent-[var(--color-violet-deep)]"
          />
          Hide mature language
        </label>
        {filtersActive ? (
          <Button variant="ghost" size="sm" onClick={clearAll} icon={<RotateCcw className="size-4" aria-hidden />}>
            Clear filters
          </Button>
        ) : null}
      </div>

      <div ref={resultsRef} className="scroll-mt-24">
        <p className="text-sm text-muted" aria-live="polite">
          {result.total === dictionary.entries.length
            ? `Showing all ${result.total.toLocaleString()} terms`
            : `${result.total.toLocaleString()} ${result.total === 1 ? "match" : "matches"}`}
          {result.pageCount > 1 ? ` · page ${result.page} of ${result.pageCount}` : ""}
        </p>
      </div>

      {result.items.length > 0 ? (
        <>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {result.items.map((entry) => (
              <li key={entry.id}>
                <DictionaryCard entry={entry} />
              </li>
            ))}
          </ul>
          <DictionaryPagination page={result.page} pageCount={result.pageCount} onPage={goToPage} />
        </>
      ) : (
        <div className="flex flex-col items-center rounded-panel border-2 border-dashed border-ink/30 px-6 py-16 text-center">
          <SearchX className="size-10 text-muted" aria-hidden />
          <h2 className="mt-4 text-2xl font-bold">No slang matches that.</h2>
          <p className="mt-2 max-w-sm text-muted">
            {hasText ? `Nothing for “${query.text.trim()}” with these filters.` : "No terms match these filters."} Try a different word or clear the filters.
          </p>
          <Button variant="outline" className="mt-6" onClick={clearAll}>
            Clear filters
          </Button>
        </div>
      )}
    </div>
  );
}

function LoadingState() {
  return (
    <div aria-busy="true" aria-label="Loading dictionary">
      <div className="h-16 animate-pulse rounded-full bg-line" />
      <div className="mt-5 flex gap-2">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="h-10 w-24 animate-pulse rounded-full bg-line" />
        ))}
      </div>
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="h-44 animate-pulse rounded-card bg-line/70" />
        ))}
      </div>
    </div>
  );
}

function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center rounded-panel border-2 border-ink bg-white px-6 py-16 text-center">
      <AlertTriangle className="size-10 text-coral-deep" aria-hidden />
      <h2 className="mt-4 text-2xl font-bold">The dictionary couldn't load.</h2>
      <p className="mt-2 max-w-md text-muted">{message}</p>
      {onRetry ? (
        <Button variant="outline" className="mt-6" onClick={onRetry} icon={<RotateCcw className="size-4" aria-hidden />}>
          Try again
        </Button>
      ) : null}
    </div>
  );
}
