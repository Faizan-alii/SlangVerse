/**
 * Builds the in-memory Dictionary from raw record files. Pure and synchronous, and free of Vite-only APIs,
 * so Node scripts (validation, DFA report and benchmark), tests and the app all share it.
 * The Vite-specific data loading stays in slangRepository.ts.
 */
import { CATEGORIES } from "../../data/slang/slang.categories.ts";
import { buildEntry, recordId, validateRecords, type FileInput, type ValidationIssue } from "../../data/slang/slang.schema.ts";
import type { CategoryId, SlangEntry, VerificationFile } from "../../data/slang/slang.types.ts";
import { SlangSearchIndex } from "./slangSearch.ts";

export interface CategoryCount {
  id: CategoryId;
  label: string;
  description: string;
  count: number;
}

export interface Dictionary {
  /** Valid entries, sorted A–Z by normalised term. */
  entries: SlangEntry[];
  byId: ReadonlyMap<string, SlangEntry>;
  index: SlangSearchIndex;
  /** Categories that have at least one entry, with counts. */
  categories: CategoryCount[];
  /** Distinct regions present in the data, A–Z. */
  regions: string[];
  issues: ValidationIssue[];
  invalidCount: number;
  duplicateCount: number;
  hasPopularity: boolean;
  hasVerificationDates: boolean;
}

/** Builds a Dictionary from raw files. Pure and synchronous: used by the app, scripts, tests and benchmarks. */
export function createDictionary(files: FileInput[], verification: VerificationFile = {}): Dictionary {
  const { valid, issues, invalidCount, duplicateCount } = validateRecords(files);
  const entries = valid
    .map(({ record, category }) => buildEntry(record, category, verification[recordId(record)]))
    .sort((a, b) => (a.normalizedTerm < b.normalizedTerm ? -1 : a.normalizedTerm > b.normalizedTerm ? 1 : a.id < b.id ? -1 : 1));

  const counts = new Map<CategoryId, number>();
  const regions = new Set<string>();
  for (const e of entries) {
    for (const c of e.categories) counts.set(c, (counts.get(c) ?? 0) + 1);
    for (const r of e.region) regions.add(r);
  }

  return {
    entries,
    byId: new Map(entries.map((e) => [e.id, e])),
    index: new SlangSearchIndex(entries),
    categories: CATEGORIES.filter((c) => counts.has(c.id)).map((c) => ({ id: c.id, label: c.label, description: c.description, count: counts.get(c.id)! })),
    regions: [...regions].sort(),
    issues,
    invalidCount,
    duplicateCount,
    hasPopularity: entries.some((e) => e.popularity !== undefined),
    hasVerificationDates: entries.some((e) => e.lastVerified !== undefined),
  };
}
