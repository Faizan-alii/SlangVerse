import type { CategoryId, EntryStatus, Offensiveness, VerificationStatus } from "../../data/slang/slang.types";
import type { SortKey } from "../../services/slang/slangFilters";
import type { BadgeTone } from "../ui/Badge";

/** Shared display labels/tones so cards, filters and details stay consistent. */
export const SORT_LABELS: Record<SortKey, string> = {
  relevance: "Best match",
  az: "A–Z",
  za: "Z–A",
  popular: "Most popular",
  recent: "Recently verified",
};

export const STATUS_LABELS: Record<EntryStatus, string> = {
  current: "In use",
  emerging: "Emerging",
  dated: "Dated",
  historical: "Historical",
};

export const OFFENSIVENESS_LABELS: Record<Offensiveness, string> = {
  none: "Safe",
  mild: "Mildly rude",
  vulgar: "Vulgar",
  offensive: "Offensive",
};

export const VERIFICATION_LABELS: Record<VerificationStatus, { label: string; tone: BadgeTone; help: string }> = {
  corroborated: {
    label: "Corroborated",
    tone: "mint",
    help: "Wiktionary records this term with a slang, informal, internet or regional label. The meaning here is written independently in plain English.",
  },
  attested: {
    label: "Term attested",
    tone: "violet",
    help: "Wiktionary has an entry for this term, but no slang label was detected, so the slang sense here is editorial.",
  },
  unverified: {
    label: "Editorial",
    tone: "neutral",
    help: "No external reference was found automatically. This entry is written by the SlangVerse team and is waiting for a source.",
  },
};

/** Three tones across all categories, so the grid never becomes a rainbow. */
const CATEGORY_TONE: Partial<Record<CategoryId, BadgeTone>> = {
  "gen-z": "mint",
  "gen-alpha": "mint",
  abbreviations: "neutral",
  gaming: "violet",
  twitch: "violet",
  discord: "violet",
  memes: "coral",
  catchphrases: "coral",
  dating: "coral",
};

export function categoryTone(id: CategoryId): BadgeTone {
  return CATEGORY_TONE[id] ?? "violet";
}
