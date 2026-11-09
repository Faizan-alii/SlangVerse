/**
 * Lightweight runtime validation for dictionary records (no schema library needed).
 * Used by the app at load time, by scripts/validate-dictionary.ts and by the tests.
 * Invalid records are reported, never silently dropped: the loader excludes them from the UI
 * and returns the issues so they can be shown/logged.
 */
import { CATEGORY_IDS } from "./slang.categories.ts";
import { compactText, normalizeText, slugify } from "../../services/slang/slangNormalizer.ts";
import type {
  CategoryId,
  EntryStatus,
  Formality,
  Offensiveness,
  PartOfSpeech,
  Popularity,
  SlangEntry,
  SlangRecord,
  SlangSense,
  SlangSource,
  Tone,
  VerificationRecord,
} from "./slang.types.ts";

export const PARTS_OF_SPEECH: ReadonlySet<PartOfSpeech> = new Set<PartOfSpeech>([
  "noun", "verb", "adjective", "adverb", "interjection", "phrase", "acronym", "abbreviation", "emoji", "suffix",
]);
export const TONES: ReadonlySet<Tone> = new Set<Tone>([
  "positive", "negative", "neutral", "humorous", "sarcastic", "affectionate", "dismissive", "emphatic", "ironic",
]);
export const FORMALITIES: ReadonlySet<Formality> = new Set<Formality>(["very-informal", "informal", "neutral"]);
export const OFFENSIVENESS_LEVELS: ReadonlySet<Offensiveness> = new Set<Offensiveness>(["none", "mild", "vulgar", "offensive"]);
export const STATUSES: ReadonlySet<EntryStatus> = new Set<EntryStatus>(["current", "emerging", "dated", "historical"]);
export const POPULARITIES: ReadonlySet<Popularity> = new Set<Popularity>(["very-common", "common", "niche"]);

const KNOWN_KEYS = new Set<keyof SlangRecord>([
  "term", "id", "meaning", "definition", "pos", "examples", "senses", "subcategory", "also", "synonyms", "alt",
  "abbreviations", "stands_for", "pronunciation", "origin", "region", "platform", "usage", "tone", "formality",
  "offensiveness", "popularity", "status", "sources",
]);

export type IssueLevel = "error" | "warning";

export interface ValidationIssue {
  level: IssueLevel;
  file: string;
  term: string;
  message: string;
}

const isString = (v: unknown): v is string => typeof v === "string";
const isNonEmptyString = (v: unknown): v is string => isString(v) && v.trim().length > 0;
const isStringArray = (v: unknown): v is string[] => Array.isArray(v) && v.every(isNonEmptyString);
const isRecordObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** Derives the stable id for a record: explicit `id`, otherwise the slugified term. */
export function recordId(record: Pick<SlangRecord, "id" | "term">): string {
  return record.id ?? slugify(record.term);
}

function checkSource(source: unknown, push: (msg: string) => void) {
  if (!isRecordObject(source)) return push("source must be an object");
  if (!isNonEmptyString(source.name)) push("source.name is required");
  if (source.url !== undefined && !(isString(source.url) && /^https?:\/\//.test(source.url))) push(`source.url must be http(s): ${String(source.url)}`);
}

function checkSense(sense: unknown, index: number, push: (msg: string) => void) {
  if (!isRecordObject(sense)) return push(`senses[${index}] must be an object`);
  if (!isNonEmptyString(sense.meaning)) push(`senses[${index}].meaning is required`);
  if (!isStringArray(sense.examples)) push(`senses[${index}].examples must be a list of sentences`);
  if (sense.partOfSpeech !== undefined && !PARTS_OF_SPEECH.has(sense.partOfSpeech as PartOfSpeech)) push(`senses[${index}].partOfSpeech is invalid`);
}

/** Validates one record's shape and values. Cross-record checks (duplicates) live in `validateRecords`. */
export function validateRecord(raw: unknown, file: string): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const term = isRecordObject(raw) && isString(raw.term) ? raw.term : "(missing term)";
  const error = (message: string) => issues.push({ level: "error", file, term, message });
  const warn = (message: string) => issues.push({ level: "warning", file, term, message });

  if (!isRecordObject(raw)) {
    error("entry must be an object");
    return issues;
  }
  for (const key of Object.keys(raw)) if (!KNOWN_KEYS.has(key as keyof SlangRecord)) error(`unknown field "${key}"`);

  if (!isNonEmptyString(raw.term)) error("term is required");
  else if (!normalizeText(raw.term)) error("term has no letters or digits");
  if (!isNonEmptyString(raw.meaning)) error("meaning is required");
  if (raw.id !== undefined && !(isNonEmptyString(raw.id) && /^[a-z0-9-]+$/.test(raw.id))) error("id must be lowercase letters, digits and dashes");
  if (raw.pos === undefined) warn("pos (part of speech) is missing");
  else if (!PARTS_OF_SPEECH.has(raw.pos as PartOfSpeech)) error(`pos "${String(raw.pos)}" is invalid`);
  if (raw.examples === undefined || (Array.isArray(raw.examples) && raw.examples.length === 0)) warn("no example sentence");
  else if (!isStringArray(raw.examples)) error("examples must be a list of sentences");
  if (raw.senses !== undefined) {
    if (!Array.isArray(raw.senses)) error("senses must be a list");
    else raw.senses.forEach((s, i) => checkSense(s, i, error));
  }
  for (const key of ["synonyms", "alt", "abbreviations", "region", "platform"] as const) {
    if (raw[key] !== undefined && !isStringArray(raw[key])) error(`${key} must be a list of strings`);
  }
  if (raw.also !== undefined) {
    if (!Array.isArray(raw.also)) error("also must be a list of categories");
    else for (const c of raw.also) if (!CATEGORY_IDS.has(c as CategoryId)) error(`also: unknown category "${String(c)}"`);
  }
  if (raw.tone !== undefined) {
    if (!Array.isArray(raw.tone)) error("tone must be a list");
    else for (const t of raw.tone) if (!TONES.has(t as Tone)) error(`tone "${String(t)}" is invalid`);
  }
  if (raw.formality !== undefined && !FORMALITIES.has(raw.formality as Formality)) error(`formality "${String(raw.formality)}" is invalid`);
  if (raw.offensiveness !== undefined && !OFFENSIVENESS_LEVELS.has(raw.offensiveness as Offensiveness)) error(`offensiveness "${String(raw.offensiveness)}" is invalid`);
  if (raw.status !== undefined && !STATUSES.has(raw.status as EntryStatus)) error(`status "${String(raw.status)}" is invalid`);
  if (raw.popularity !== undefined && !POPULARITIES.has(raw.popularity as Popularity)) error(`popularity "${String(raw.popularity)}" is invalid`);
  for (const key of ["definition", "subcategory", "stands_for", "pronunciation", "origin", "usage"] as const) {
    if (raw[key] !== undefined && !isNonEmptyString(raw[key])) error(`${key} must be non-empty text`);
  }
  if (raw.sources !== undefined) {
    if (!Array.isArray(raw.sources)) error("sources must be a list");
    else raw.sources.forEach((s) => checkSource(s, error));
  }
  return issues;
}

export interface FileInput {
  file: string;
  category: CategoryId | string;
  entries: unknown[];
}

export interface ValidatedRecord {
  record: SlangRecord;
  category: CategoryId;
  file: string;
}

export interface ValidationResult {
  valid: ValidatedRecord[];
  issues: ValidationIssue[];
  /** Records excluded because of errors (still listed in `issues`). */
  invalidCount: number;
  duplicateCount: number;
}

/**
 * Validates all files together: per-record checks plus
 *  - duplicate ids,
 *  - duplicate normalised terms (same expression twice: merge them as senses instead),
 *  - an alternative spelling that is another entry's main term (warning).
 * Records with errors are excluded from `valid`. The first occurrence of a duplicate is kept.
 */
export function validateRecords(files: FileInput[]): ValidationResult {
  const issues: ValidationIssue[] = [];
  const valid: ValidatedRecord[] = [];
  const seenIds = new Map<string, string>();
  const seenTerms = new Map<string, string>();
  let invalidCount = 0;
  let duplicateCount = 0;

  for (const { file, category, entries } of files) {
    if (!CATEGORY_IDS.has(category as CategoryId)) {
      issues.push({ level: "error", file, term: "(file)", message: `unknown category "${category}"` });
      invalidCount += entries.length;
      continue;
    }
    for (const raw of entries) {
      const recordIssues = validateRecord(raw, file);
      issues.push(...recordIssues);
      if (recordIssues.some((i) => i.level === "error")) {
        invalidCount++;
        continue;
      }
      const record = raw as SlangRecord;
      const id = recordId(record);
      const compact = compactText(record.term);
      const where = `${file} → "${record.term}"`;
      if (seenIds.has(id)) {
        issues.push({ level: "error", file, term: record.term, message: `duplicate id "${id}" (also ${seenIds.get(id)})` });
        duplicateCount++;
        continue;
      }
      if (seenTerms.has(compact)) {
        issues.push({ level: "error", file, term: record.term, message: `duplicate term (also ${seenTerms.get(compact)}); add extra meanings as "senses" instead` });
        duplicateCount++;
        continue;
      }
      seenIds.set(id, where);
      seenTerms.set(compact, where);
      valid.push({ record, category: category as CategoryId, file });
    }
  }

  // Alternative spellings that collide with a main term usually mean two entries should be merged.
  for (const { record, file } of valid) {
    for (const alt of record.alt ?? []) {
      const owner = seenTerms.get(compactText(alt));
      if (owner && compactText(alt) !== compactText(record.term)) {
        issues.push({ level: "warning", file, term: record.term, message: `alternative spelling "${alt}" is also a main term (${owner})` });
      }
    }
  }

  return { valid, issues, invalidCount, duplicateCount };
}

const WIKTIONARY_LICENSE = "CC BY-SA 4.0";

/** Expands a validated record into the full runtime entry, merging external verification data. */
export function buildEntry(record: SlangRecord, category: CategoryId, verification?: VerificationRecord): SlangEntry {
  const examples = record.examples ?? [];
  const pos = record.pos ?? "phrase";
  const primarySense: SlangSense = { meaning: record.meaning, definition: record.definition, examples, partOfSpeech: pos };
  const sources: SlangSource[] = [...(record.sources ?? [])];
  if (verification && verification.status !== "unverified" && verification.url) {
    sources.push({
      name: "Wiktionary",
      url: verification.url,
      license: WIKTIONARY_LICENSE,
      accessed: verification.checked,
      note:
        verification.status === "corroborated"
          ? `Entry exists with label(s): ${(verification.labels ?? []).join(", ")}`
          : "Entry exists; no slang/informal label detected, so the slang sense here is editorial",
    });
  }
  const categories = [category, ...(record.also ?? []).filter((c) => c !== category)];
  return {
    id: recordId(record),
    term: record.term,
    normalizedTerm: normalizeText(record.term),
    meaning: record.meaning,
    definition: record.definition,
    category,
    categories,
    subcategory: record.subcategory,
    partOfSpeech: pos,
    senses: [primarySense, ...(record.senses ?? [])],
    examples,
    synonyms: record.synonyms ?? [],
    alternativeSpellings: record.alt ?? [],
    abbreviations: record.abbreviations ?? [],
    standsFor: record.stands_for,
    pronunciation: record.pronunciation,
    origin: record.origin,
    region: record.region ?? ["Global"],
    platform: record.platform ?? [],
    usageContext: record.usage,
    tone: record.tone ?? [],
    formality: record.formality ?? "informal",
    offensiveness: record.offensiveness ?? "none",
    popularity: record.popularity,
    status: record.status ?? "current",
    sources,
    verification: verification?.status ?? (record.sources?.length ? "attested" : "unverified"),
    lastVerified: verification?.checked,
  };
}
