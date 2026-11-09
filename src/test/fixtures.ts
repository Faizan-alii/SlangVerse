import type { FileInput } from "../data/slang/slang.schema";
import type { VerificationFile } from "../data/slang/slang.types";

/** The real dataset, loaded eagerly for tests (the app loads it lazily). */
const entryModules = import.meta.glob<{ category: string; entries: unknown[] }>("../data/slang/entries/*.json", { eager: true, import: "default" });
const verificationModules = import.meta.glob<VerificationFile>("../data/slang/verification.json", { eager: true, import: "default" });

export const realFiles: FileInput[] = Object.entries(entryModules).map(([path, data]) => ({
  file: path.split("/").pop()!,
  category: data.category,
  entries: data.entries,
}));

export const realVerification: VerificationFile = Object.values(verificationModules)[0] ?? {};

/** A tiny hand-built dataset for precise search/filter assertions. */
export const fixtureFiles: FileInput[] = [
  {
    file: "gen-z.json",
    category: "gen-z",
    entries: [
      { term: "rizz", meaning: "Charm; ability to attract someone.", pos: "noun", examples: ["He has rizz."], alt: ["riz"], synonyms: ["game"] },
      { term: "no cap", meaning: "No lie; for real.", pos: "phrase", examples: ["It's true, no cap."], also: ["aave"] },
      { term: "sus", meaning: "Suspicious or questionable.", pos: "adjective", examples: ["That's sus."], also: ["gaming"] },
      { term: "mid", meaning: "Average, unimpressive.", pos: "adjective", examples: ["The film was mid."], region: ["United States"] },
      {
        term: "beta",
        meaning: "Insult for a weak man.",
        pos: "noun",
        examples: ["He's such a beta."],
        offensiveness: "mild",
        senses: [{ meaning: "Son or child (affectionate).", context: "South Asia", examples: ["Beta, eat."] }],
      },
    ],
  },
  {
    file: "abbreviations.json",
    category: "abbreviations",
    entries: [
      { term: "iykyk", meaning: "If you know, you know.", pos: "acronym", stands_for: "if you know, you know", examples: ["That spot... iykyk."] },
      { term: "fr", meaning: "For real.", pos: "acronym", stands_for: "for real", examples: ["I'm tired fr."] },
      { term: "wtf", meaning: "Shock or disbelief.", pos: "acronym", stands_for: "what the f***", examples: ["wtf happened"], offensiveness: "vulgar" },
    ],
  },
];
