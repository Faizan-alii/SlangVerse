import { useState } from "react";
import type { CategoryId } from "../../data/slang/slang.types";
import { getCategory } from "../../data/slang/slang.categories";
import type { CategoryFacet } from "../../services/slang/slangFilters";
import { Chip } from "../ui/Chip";

interface CategoryFilterProps {
  facets: CategoryFacet[];
  selected: CategoryId[];
  onToggle: (id: CategoryId) => void;
  onClear: () => void;
}

const COLLAPSED_COUNT = 10;

/**
 * Multi-select category chips with live counts for the current search.
 * Categories with no matches are hidden; selected ones always stay visible.
 */
export function CategoryFilter({ facets, selected, onToggle, onClear }: CategoryFilterProps) {
  const [expanded, setExpanded] = useState(false);
  const selectedSet = new Set(selected);
  const visible = facets.filter((f) => f.count > 0 || selectedSet.has(f.id));
  for (const id of selected) if (!visible.some((f) => f.id === id)) visible.push({ id, count: 0 });
  const shown = expanded ? visible : visible.slice(0, Math.max(COLLAPSED_COUNT, selected.length));
  const hiddenCount = visible.length - shown.length;

  return (
    <div role="group" aria-label="Filter by category" className="flex flex-wrap gap-2">
      <Chip selected={selected.length === 0} onClick={onClear}>
        All
      </Chip>
      {shown.map((facet) => (
        <Chip key={facet.id} selected={selectedSet.has(facet.id)} onClick={() => onToggle(facet.id)}>
          {getCategory(facet.id).label}
          <span className="ml-1.5 tabular-nums opacity-60">{facet.count}</span>
        </Chip>
      ))}
      {hiddenCount > 0 || expanded ? (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="h-10 rounded-full px-3 font-display text-sm font-bold text-violet-deep underline-offset-4 hover:underline"
          aria-expanded={expanded}
        >
          {expanded ? "Show fewer" : `+${hiddenCount} more`}
        </button>
      ) : null}
    </div>
  );
}
