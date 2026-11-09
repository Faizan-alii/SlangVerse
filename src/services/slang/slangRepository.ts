/**
 * The only module that knows where dictionary data lives.
 *
 * Today: JSON files in src/data/slang/entries, loaded lazily as a separate chunk the first time
 * the dictionary is needed (the homepage never downloads it). To move to SQLite/Supabase later,
 * replace `loadRawData()` and keep the `Dictionary` shape; nothing in the UI changes.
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

/** Lazy loaders: Vite turns each into its own chunk. */
const entryFiles = import.meta.glob<{ category: string; entries: unknown[] }>("../../data/slang/entries/*.json", { import: "default" });
const verificationFile = import.meta.glob<VerificationFile>("../../data/slang/verification.json", { import: "default" });

async function loadRawData(): Promise<{ files: FileInput[]; verification: VerificationFile }> {
  const files = await Promise.all(
    Object.entries(entryFiles).map(async ([path, load]) => {
      const data = await load();
      return { file: path.split("/").pop() ?? path, category: data.category, entries: data.entries };
    }),
  );
  const verificationLoader = Object.values(verificationFile)[0];
  const verification = verificationLoader ? await verificationLoader() : {};
  return { files: files.sort((a, b) => a.file.localeCompare(b.file)), verification };
}

let cached: Promise<Dictionary> | null = null;

/** Loads and indexes the dictionary once; later calls reuse the same promise. */
export function loadDictionary(): Promise<Dictionary> {
  if (!cached) {
    cached = loadRawData()
      .then(({ files, verification }) => {
        const dictionary = createDictionary(files, verification);
        if (dictionary.invalidCount + dictionary.duplicateCount > 0 && import.meta.env.DEV) {
          console.warn(`[dictionary] ${dictionary.invalidCount} invalid and ${dictionary.duplicateCount} duplicate records excluded; run "npm run validate:dictionary" for the full report.`);
        }
        return dictionary;
      })
      .catch((error: unknown) => {
        cached = null; // allow retry
        throw error;
      });
  }
  return cached;
}
