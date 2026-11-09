/** Shared helpers for the dictionary scripts (Node, run with --experimental-strip-types). */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { FileInput } from "../src/data/slang/slang.schema.ts";

export const ROOT = join(import.meta.dirname, "..");
export const ENTRIES_DIR = join(ROOT, "src", "data", "slang", "entries");
export const VERIFICATION_FILE = join(ROOT, "src", "data", "slang", "verification.json");

/** Reads every entries/*.json file. Throws with the file name if JSON is malformed. */
export function readEntryFiles(): FileInput[] {
  return readdirSync(ENTRIES_DIR)
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map((file) => {
      const raw = readFileSync(join(ENTRIES_DIR, file), "utf8");
      try {
        const data = JSON.parse(raw) as { category: string; entries: unknown[] };
        return { file, category: data.category, entries: Array.isArray(data.entries) ? data.entries : [] };
      } catch (error) {
        throw new Error(`${file}: invalid JSON (${(error as Error).message})`);
      }
    });
}

/** Writes a category file with one entry per line, so diffs stay readable. */
export function writeEntryFile(file: string, category: string, entries: unknown[]): void {
  const body = entries.map((e) => "    " + JSON.stringify(e)).join(",\n");
  writeFileSync(join(ENTRIES_DIR, file), `{\n  "category": ${JSON.stringify(category)},\n  "entries": [\n${body}\n  ]\n}\n`);
}
