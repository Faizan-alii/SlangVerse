import { useId } from "react";
import { Search, X } from "lucide-react";

export const MAX_QUERY_LENGTH = 80;

interface DictionarySearchProps {
  value: string;
  onChange: (value: string) => void;
  hint?: string;
}

export function DictionarySearch({ value, onChange, hint }: DictionarySearchProps) {
  const id = useId();
  const hintId = useId();
  return (
    <div>
      <div className="relative">
        <label htmlFor={id} className="sr-only">
          Search slang by word, meaning, abbreviation or spelling
        </label>
        <Search className="pointer-events-none absolute top-1/2 left-5 size-5 -translate-y-1/2 text-muted" aria-hidden />
        <input
          id={id}
          type="search"
          value={value}
          onChange={(event) => onChange(event.target.value.slice(0, MAX_QUERY_LENGTH))}
          placeholder="Try “rizz”, “no cap”, “iykyk” or “suspicious”"
          autoComplete="off"
          spellCheck={false}
          aria-describedby={hint ? hintId : undefined}
          className="h-16 w-full rounded-full border-2 border-ink bg-white pr-14 pl-13 font-display text-lg font-semibold placeholder:font-medium placeholder:text-ink/35 focus:shadow-sticker focus:outline-none [&::-webkit-search-cancel-button]:hidden"
        />
        {value ? (
          <button
            type="button"
            onClick={() => onChange("")}
            aria-label="Clear search"
            className="absolute top-1/2 right-3 flex size-10 -translate-y-1/2 items-center justify-center rounded-full hover:bg-ink/5"
          >
            <X className="size-5" aria-hidden />
          </button>
        ) : null}
      </div>
      {hint ? (
        <p id={hintId} className="mt-2 pl-5 text-sm text-coral-deep">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
