/**
 * Dictionary validation report.
 *   npm run validate:dictionary            → report, exit 1 if any errors
 *   npm run validate:dictionary -- --format → also rewrite entry files one-entry-per-line
 */
import { existsSync, readFileSync } from "node:fs";
import { readEntryFiles, VERIFICATION_FILE, writeEntryFile } from "./dictionaryFiles.ts";
import { validateRecords, recordId } from "../src/data/slang/slang.schema.ts";
import { CATEGORIES } from "../src/data/slang/slang.categories.ts";
import type { SlangRecord, VerificationFile } from "../src/data/slang/slang.types.ts";

const files = readEntryFiles();
if (process.argv.includes("--format")) {
  for (const f of files) writeEntryFile(f.file, String(f.category), f.entries);
  console.log(`Formatted ${files.length} files.`);
}

const { valid, issues, invalidCount, duplicateCount } = validateRecords(files);
const totalRecords = files.reduce((n, f) => n + f.entries.length, 0);
const errors = issues.filter((i) => i.level === "error");
const warnings = issues.filter((i) => i.level === "warning");
const records = valid.map((v) => v.record as SlangRecord);

const verification: VerificationFile = existsSync(VERIFICATION_FILE) ? JSON.parse(readFileSync(VERIFICATION_FILE, "utf8")) : {};
const statusCount = { corroborated: 0, attested: 0, unverified: 0 };
for (const r of records) statusCount[verification[recordId(r)]?.status ?? (r.sources?.length ? "attested" : "unverified")]++;

const pad = (s: string | number, n: number) => String(s).padEnd(n);
const line = (label: string, value: string | number) => console.log(`  ${pad(label, 34)}${value}`);

console.log("\nSlangVerse dictionary report");
console.log("────────────────────────────────────────────");
line("Files", files.length);
line("Total records", totalRecords);
line("Unique valid entries", valid.length);
line("Invalid records (excluded)", invalidCount);
line("Duplicate records (excluded)", duplicateCount);
line("Missing definitions (meaning only)", records.filter((r) => !r.definition).length);
line("Missing examples", records.filter((r) => !r.examples?.length).length);
line("Missing part of speech", records.filter((r) => !r.pos).length);
line("Missing categories", invalidCount ? "see errors" : 0);
line("Entries with multiple meanings", records.filter((r) => (r.senses?.length ?? 0) > 0).length);
line("Entries with a stated origin", records.filter((r) => r.origin).length);
line("Mature (vulgar/offensive)", records.filter((r) => r.offensiveness === "vulgar" || r.offensiveness === "offensive").length);
line("Sources: corroborated", statusCount.corroborated);
line("Sources: attested", statusCount.attested);
line("Sources: unverified (no source)", statusCount.unverified);

console.log("\nEntries by primary category");
const byCategory = new Map<string, number>();
for (const v of valid) byCategory.set(v.category, (byCategory.get(v.category) ?? 0) + 1);
for (const c of CATEGORIES) if (byCategory.has(c.id)) line(c.label, byCategory.get(c.id)!);

if (errors.length) {
  console.log(`\nErrors (${errors.length})`);
  for (const e of errors) console.log(`  ✗ ${e.file} · "${e.term}": ${e.message}`);
}
if (warnings.length) {
  console.log(`\nWarnings (${warnings.length})`);
  for (const w of warnings.slice(0, 60)) console.log(`  ! ${w.file} · "${w.term}": ${w.message}`);
  if (warnings.length > 60) console.log(`  … ${warnings.length - 60} more`);
}
console.log("");
process.exit(errors.length ? 1 : 0);
