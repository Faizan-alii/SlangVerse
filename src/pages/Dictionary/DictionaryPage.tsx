import { useDeferredValue, useId, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Search, SearchX, X } from "lucide-react";
import { PageHeader } from "../../components/layout/PageHeader";
import { SlangCard } from "../../components/cards/SlangCard";
import { Chip } from "../../components/ui/Chip";
import { Button } from "../../components/ui/Button";
import { slangCategories, slangEntries } from "../../data/mockSlangData";
import { filterSlang, type CategoryFilter } from "../../utils/slangFilters";
import { useDocumentTitle } from "../../hooks/useDocumentTitle";

const filters: CategoryFilter[] = ["All", ...slangCategories];

export default function DictionaryPage() {
  useDocumentTitle("Dictionary");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<CategoryFilter>("All");
  const deferredQuery = useDeferredValue(query);
  const searchId = useId();

  const results = useMemo(() => filterSlang(slangEntries, deferredQuery, category), [deferredQuery, category]);

  function reset() {
    setQuery("");
    setCategory("All");
  }

  return (
    <>
      <PageHeader
        surface="coral"
        title="Dictionary"
        description={`${slangEntries.length} terms and counting. Search by word, meaning or example, or filter by vibe.`}
      />

      <section aria-label="Slang dictionary" className="container-page mt-8">
        <div className="flex flex-col gap-5">
          <div className="relative">
            <label htmlFor={searchId} className="sr-only">
              Search slang
            </label>
            <Search className="pointer-events-none absolute top-1/2 left-5 size-5 -translate-y-1/2 text-muted" aria-hidden />
            <input
              id={searchId}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value.slice(0, 60))}
              placeholder="Search “rizz”, “charm”, “outfit”…"
              autoComplete="off"
              className="h-16 w-full rounded-full border-2 border-ink bg-white pr-14 pl-13 font-display text-lg font-semibold placeholder:font-medium placeholder:text-ink/35 focus:shadow-sticker focus:outline-none [&::-webkit-search-cancel-button]:hidden"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="absolute top-1/2 right-3 flex size-10 -translate-y-1/2 items-center justify-center rounded-full hover:bg-ink/5"
              >
                <X className="size-5" aria-hidden />
              </button>
            ) : null}
          </div>

          <div role="group" aria-label="Filter by category" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
            {filters.map((filter) => (
              <Chip key={filter} selected={category === filter} onClick={() => setCategory(filter)} className="shrink-0">
                {filter}
              </Chip>
            ))}
          </div>

          <p className="text-sm text-muted" aria-live="polite">
            {results.length === slangEntries.length ? `Showing all ${results.length} terms` : `${results.length} of ${slangEntries.length} terms`}
          </p>
        </div>

        {results.length > 0 ? (
          <motion.ul layout className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <AnimatePresence initial={false}>
              {results.map((entry) => (
                <motion.li
                  key={entry.id}
                  layout
                  initial={{ opacity: 0, scale: 0.97 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.97 }}
                  transition={{ duration: 0.22 }}
                >
                  <SlangCard entry={entry} />
                </motion.li>
              ))}
            </AnimatePresence>
          </motion.ul>
        ) : (
          <div className="mt-6 flex flex-col items-center rounded-panel border-2 border-dashed border-ink/30 px-6 py-16 text-center">
            <SearchX className="size-10 text-muted" aria-hidden />
            <h2 className="mt-4 text-2xl font-bold">No slang matches that.</h2>
            <p className="mt-2 max-w-sm text-muted">
              Nothing for “{query.trim() || category}”. Try a different word or clear the filters.
            </p>
            <Button variant="outline" className="mt-6" onClick={reset}>
              Clear filters
            </Button>
          </div>
        )}
      </section>
    </>
  );
}
