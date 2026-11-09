import type { CategoryId } from "./slang.types.ts";

export interface CategoryInfo {
  id: CategoryId;
  label: string;
  description: string;
  /** Groups categories in the filter UI. */
  group: "Generations" | "Platforms" | "Communities" | "Life" | "Regional" | "Formats";
}

/** Every valid category. The validator rejects any entry whose category isn't listed here. */
export const CATEGORIES: CategoryInfo[] = [
  { id: "gen-z", label: "Gen-Z", group: "Generations", description: "Everyday slang popular with people born roughly 1997–2012." },
  { id: "gen-alpha", label: "Gen-Alpha", group: "Generations", description: "Slang spreading among kids and young teens, much of it from short-form video and gaming." },
  { id: "classic-internet", label: "Classic Internet", group: "Generations", description: "Older internet slang from forums, IRC and early social media that is still understood." },
  { id: "social-media", label: "Social Media", group: "Platforms", description: "Terms used across social platforms in general." },
  { id: "tiktok", label: "TikTok", group: "Platforms", description: "Language born on or popularised by TikTok." },
  { id: "instagram", label: "Instagram", group: "Platforms", description: "Instagram features and the slang around them." },
  { id: "twitter-x", label: "Twitter / X", group: "Platforms", description: "Terms from Twitter (now X) culture." },
  { id: "discord", label: "Discord", group: "Platforms", description: "Community and server language from Discord." },
  { id: "twitch", label: "Twitch", group: "Platforms", description: "Livestream chat language, including emote names used as words." },
  { id: "gaming", label: "Gaming", group: "Communities", description: "Words gamers use for play, skill and online matches." },
  { id: "memes", label: "Meme Culture", group: "Communities", description: "Words and formats that come from memes." },
  { id: "catchphrases", label: "Viral Catchphrases", group: "Communities", description: "Whole phrases that went viral and became shorthand." },
  { id: "music-hip-hop", label: "Music & Hip-Hop", group: "Communities", description: "Slang from music scenes, especially hip-hop, that crossed into everyday speech." },
  {
    id: "aave",
    label: "AAVE-rooted",
    group: "Communities",
    description:
      "Expressions from African American Vernacular English (AAVE) that spread online. AAVE is a full dialect with its own grammar; these entries note the origin so it isn't erased when the words go mainstream.",
  },
  { id: "crypto-web3", label: "Crypto & Web3", group: "Communities", description: "Slang from cryptocurrency and Web3 communities." },
  { id: "tech-dev", label: "Tech & Developer", group: "Communities", description: "Informal language from software developers and tech workers." },
  { id: "dating", label: "Dating & Relationships", group: "Life", description: "Terms for dating, romance and relationship behaviour." },
  { id: "friendship", label: "Friendship", group: "Life", description: "Words for friends and friend-group dynamics." },
  { id: "school", label: "School & College", group: "Life", description: "Student slang for classes, exams and campus life." },
  { id: "workplace", label: "Workplace", group: "Life", description: "Office and work-culture slang." },
  { id: "abbreviations", label: "Abbreviations", group: "Formats", description: "Acronyms and shortenings used in chat and texting." },
  { id: "british", label: "British", group: "Regional", description: "Slang most common in the UK, including Multicultural London English." },
  { id: "australian", label: "Australian", group: "Regional", description: "Slang most common in Australia." },
  { id: "south-asian", label: "South Asian", group: "Regional", description: "Internet slang from Pakistan, India and the wider South Asian diaspora, often mixing English with Urdu or Hindi." },
  { id: "filipino", label: "Filipino", group: "Regional", description: "Internet slang from the Philippines, often in Tagalog or Taglish." },
];

export const CATEGORY_IDS: ReadonlySet<CategoryId> = new Set(CATEGORIES.map((c) => c.id));

const byId = new Map(CATEGORIES.map((c) => [c.id, c]));

export function getCategory(id: CategoryId): CategoryInfo {
  const info = byId.get(id);
  if (!info) throw new Error(`Unknown category: ${id}`);
  return info;
}
