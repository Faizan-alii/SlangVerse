/**
 * The three hero slabs. Shared by HeroVisual and the cinematic intro so the intro's
 * flying tokens land on exactly the right bubble, at exactly the right angle.
 */
export const heroSlabs = [
  { id: "rizz", term: "Rizz", meaning: "charm", surface: "bg-mint", rotate: -4, offset: "sm:mr-[14%]" },
  { id: "sus", term: "Sus", meaning: "suspicious", surface: "bg-violet", rotate: 3, offset: "ml-[8%] sm:ml-[18%]" },
  { id: "delulu", term: "Delulu", meaning: "delusional, hopefully", surface: "bg-coral", rotate: -2, offset: "sm:mr-[6%] sm:ml-[4%]" },
] as const;

export type HeroSlabId = (typeof heroSlabs)[number]["id"];
