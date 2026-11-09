/**
 * Filtering, faceting, sorting and pagination over a built Dictionary.
 * Pure functions: the UI passes a query object and renders the result.
 */
import type { CategoryId, Offensiveness, SlangEntry } from "../../data/slang/slang.types.ts";
import type { Dictionary } from "./slangRepository.ts";

export type SortKey = "relevance" | "az" | "za" | "popular" | "recent";

export interface DictionaryQuery {
  text: string;
  /** Empty = all categories. An entry matches if any of its categories is selected. */
  categories: CategoryId[];
  /** Empty = any region. */
  region: string;
  /** Hide vulgar and offensive entries. */
  hideMature: boolean;
  sort: SortKey;
  /** 1-based. Clamped to the available pages. */
  page: number;
  pageSize: number;
}

export interface CategoryFacet {
  id: CategoryId;
  count: number;
}

export interface DictionaryResult {
  items: SlangEntry[];
  total: number;
  page: number;
  pageCount: number;
  /** Counts per category for the current search and other filters (ignoring the category filter itself). */
  facets: CategoryFacet[];
  /** The sort actually applied (relevance falls back to A–Z when there is no search text). */
  sort: SortKey;
}

export const DEFAULT_QUERY: DictionaryQuery = { text: "", categories: [], region: "", hideMature: false, sort: "relevance", page: 1, pageSize: 24 };

export const MATURE_LEVELS: ReadonlySet<Offensiveness> = new Set<Offensiveness>(["vulgar", "offensive"]);

const POPULARITY_RANK = { "very-common": 0, common: 1, niche: 2 } as const;

/** Sort keys that make sense for this dataset: no popularity/recency sort unless the data has it. */
export function availableSorts(dictionary: Dictionary, hasText: boolean): SortKey[] {
  const sorts: SortKey[] = [];
  if (hasText) sorts.push("relevance");
  sorts.push("az", "za");
  if (dictionary.hasPopularity) sorts.push("popular");
  if (dictionary.hasVerificationDates) sorts.push("recent");
  return sorts;
}

export function queryDictionary(dictionary: Dictionary, query: DictionaryQuery): DictionaryResult {
  const { entries } = dictionary;
  const hasText = query.text.trim().length > 0;

  // 1. Text search (or everything).
  let positions: number[];
  let scores: Map<number, number> | null = null;
  if (hasText) {
    const hits = dictionary.index.search(query.text);
    scores = new Map(hits.map((h) => [h.index, h.score]));
    positions = hits.map((h) => h.index);
  } else {
    positions = entries.map((_, i) => i);
  }

  // 2. Region + maturity filters (facets are computed after these).
  const region = query.region;
  positions = positions.filter((i) => {
    const e = entries[i]!;
    if (query.hideMature && MATURE_LEVELS.has(e.offensiveness)) return false;
    if (region && !e.region.includes(region)) return false;
    return true;
  });

  const facetCounts = new Map<CategoryId, number>();
  for (const i of positions) for (const c of entries[i]!.categories) facetCounts.set(c, (facetCounts.get(c) ?? 0) + 1);

  // 3. Category filter.
  if (query.categories.length > 0) {
    const wanted = new Set(query.categories);
    positions = positions.filter((i) => entries[i]!.categories.some((c) => wanted.has(c)));
  }

  // 4. Sort. Entries are stored A–Z, so alphabetical sorts reuse their positions.
  const sort: SortKey = query.sort === "relevance" && !hasText ? "az" : query.sort;
  const alpha = (a: number, b: number) => a - b;
  switch (sort) {
    case "relevance":
      positions.sort((a, b) => scores!.get(b)! - scores!.get(a)! || alpha(a, b));
      break;
    case "az":
      positions.sort(alpha);
      break;
    case "za":
      positions.sort((a, b) => b - a);
      break;
    case "popular":
      positions.sort((a, b) => popularityRank(entries[a]!) - popularityRank(entries[b]!) || alpha(a, b));
      break;
    case "recent":
      positions.sort((a, b) => (entries[b]!.lastVerified ?? "").localeCompare(entries[a]!.lastVerified ?? "") || alpha(a, b));
      break;
  }

  // 5. Page.
  const total = positions.length;
  const pageCount = Math.max(1, Math.ceil(total / query.pageSize));
  const page = Math.min(Math.max(1, Math.floor(query.page) || 1), pageCount);
  const start = (page - 1) * query.pageSize;
  const items = positions.slice(start, start + query.pageSize).map((i) => entries[i]!);

  const facets = [...facetCounts.entries()].map(([id, count]) => ({ id, count })).sort((a, b) => b.count - a.count || a.id.localeCompare(b.id));

  return { items, total, page, pageCount, facets, sort };
}

function popularityRank(entry: SlangEntry): number {
  return entry.popularity ? POPULARITY_RANK[entry.popularity] : 3;
}
