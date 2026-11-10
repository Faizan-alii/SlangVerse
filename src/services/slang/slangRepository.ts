/**
 * The only module that knows where dictionary data lives.
 *
 * Today: JSON files in src/data/slang/entries, loaded lazily as a separate chunk the first time
 * the dictionary is needed (the homepage never downloads it). To move to SQLite/Supabase later,
 * replace `loadRawData()` and keep the `Dictionary` shape; nothing in the UI changes.
 */
import type { FileInput } from "../../data/slang/slang.schema.ts";
import type { VerificationFile } from "../../data/slang/slang.types.ts";
import { createDictionary, type Dictionary } from "./slangDictionary.ts";

// Re-exported so existing imports from this module keep working.
export { createDictionary } from "./slangDictionary.ts";
export type { CategoryCount, Dictionary } from "./slangDictionary.ts";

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
