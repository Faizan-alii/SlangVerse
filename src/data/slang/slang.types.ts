/**
 * SlangVerse dictionary data model.
 *
 * Two shapes:
 *  - `SlangRecord`: what contributors write in `entries/*.json`. Short, optional fields omitted.
 *  - `SlangEntry`: the full runtime entry the app uses, produced by `buildEntry()` in slang.schema.ts.
 * Keeping them separate lets the storage format change (JSON today, SQLite/Supabase later)
 * without touching UI code, which only sees `SlangEntry`.
 */

export type CategoryId =
  | "gen-z"
  | "gen-alpha"
  | "social-media"
  | "tiktok"
  | "instagram"
  | "twitter-x"
  | "discord"
  | "twitch"
  | "gaming"
  | "memes"
  | "abbreviations"
  | "dating"
  | "friendship"
  | "school"
  | "workplace"
  | "music-hip-hop"
  | "aave"
  | "british"
  | "australian"
  | "south-asian"
  | "filipino"
  | "crypto-web3"
  | "tech-dev"
  | "catchphrases"
  | "classic-internet";

export type PartOfSpeech =
  | "noun"
  | "verb"
  | "adjective"
  | "adverb"
  | "interjection"
  | "phrase"
  | "acronym"
  | "abbreviation"
  | "emoji"
  | "suffix";

export type Tone = "positive" | "negative" | "neutral" | "humorous" | "sarcastic" | "affectionate" | "dismissive" | "emphatic" | "ironic";

export type Formality = "very-informal" | "informal" | "neutral";

/** none: fine anywhere · mild: rude-ish · vulgar: swearing/sexual · offensive: insults that target people. */
export type Offensiveness = "none" | "mild" | "vulgar" | "offensive";

export type EntryStatus = "current" | "emerging" | "dated" | "historical";

/** Only set when a real source supports it. The app never invents a ranking. */
export type Popularity = "very-common" | "common" | "niche";

/**
 * How the entry was checked.
 *  corroborated: an external reference has the term with a slang / informal / internet label.
 *  attested:     an external reference has the term, but no slang label was detected for it.
 *  unverified:   no external reference found yet. The text is editorial and should be reviewed.
 */
export type VerificationStatus = "corroborated" | "attested" | "unverified";

export interface SlangSource {
  name: string;
  url?: string;
  /** What the source supports, e.g. "term exists with 'slang' label". */
  note?: string;
  /** Licence of the referenced material, e.g. "CC BY-SA 4.0". */
  license?: string;
  /** ISO date (YYYY-MM-DD) the source was checked. */
  accessed?: string;
}

/** One meaning of a term. Most entries have one sense; homographs have several. */
export interface SlangSense {
  meaning: string;
  definition?: string;
  /** Where this sense applies, e.g. "gaming", "dating", "Philippines". */
  context?: string;
  examples: string[];
  partOfSpeech?: PartOfSpeech;
}

/** Authoring format in entries/*.json. Field names are short but descriptive; everything optional has a default. */
export interface SlangRecord {
  term: string;
  /** Optional explicit id; otherwise derived from the term. */
  id?: string;
  meaning: string;
  definition?: string;
  pos?: PartOfSpeech;
  examples?: string[];
  /** Additional meanings beyond the main one. */
  senses?: SlangSense[];
  subcategory?: string;
  /** Extra categories this entry also belongs to (the file decides the main one). */
  also?: CategoryId[];
  synonyms?: string[];
  alt?: string[];
  abbreviations?: string[];
  /** Expansion of an acronym, e.g. "for real" for "fr". */
  stands_for?: string;
  pronunciation?: string;
  origin?: string;
  region?: string[];
  platform?: string[];
  usage?: string;
  tone?: Tone[];
  formality?: Formality;
  offensiveness?: Offensiveness;
  popularity?: Popularity;
  status?: EntryStatus;
  sources?: SlangSource[];
}

/** File layout of entries/<category>.json. */
export interface SlangRecordFile {
  category: CategoryId;
  entries: SlangRecord[];
}

/** Full runtime entry. */
export interface SlangEntry {
  id: string;
  term: string;
  normalizedTerm: string;
  meaning: string;
  definition?: string;
  category: CategoryId;
  categories: CategoryId[];
  subcategory?: string;
  partOfSpeech: PartOfSpeech;
  senses: SlangSense[];
  examples: string[];
  synonyms: string[];
  alternativeSpellings: string[];
  abbreviations: string[];
  standsFor?: string;
  pronunciation?: string;
  origin?: string;
  region: string[];
  platform: string[];
  usageContext?: string;
  tone: Tone[];
  formality: Formality;
  offensiveness: Offensiveness;
  popularity?: Popularity;
  status: EntryStatus;
  sources: SlangSource[];
  verification: VerificationStatus;
  lastVerified?: string;
}

/** Output of scripts/verify-dictionary.ts, merged into entries at load time. */
export interface VerificationRecord {
  status: VerificationStatus;
  url?: string;
  /** Wiktionary language sections found, e.g. ["English"]. */
  languages?: string[];
  /** Labels that matched, e.g. ["slang", "Internet"]. */
  labels?: string[];
  checked: string;
}

export type VerificationFile = Record<string, VerificationRecord>;
