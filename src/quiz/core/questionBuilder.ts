/**
 * Builds quiz questions from dictionary entries. Everything is deterministic: the same dictionary always gives the
 * same questions with the same options in the same order (random choices use a generator seeded from the question id).
 *
 * Source of truth: the correct answer of every question is the entry's own wording (`meaning`, a sense's meaning,
 * `standsFor`, or `term`). Distractors are other entries' wording, chosen so they cannot also be right:
 *   - not a synonym, alternative spelling or abbreviation of the target (and not listed as one by either entry);
 *   - sharing no meaningful word with the target's meaning (so "Amazing, excellent" never meets "Excellent");
 *   - not containing the target term, and not a duplicate of any other option;
 *   - of similar length to the correct answer, so the right answer is not the longest or the most detailed.
 * Entries marked offensive or vulgar, and entries without a usable meaning, produce no questions.
 */
import { getCategory } from "../../data/slang/slang.categories.ts";
import type { CategoryId, SlangSense } from "../../data/slang/slang.types.ts";
import { normalizeDictionaryTerm } from "../../preprocessing/core/textTokenizer.ts";
import { OPTION_IDS, type OptionId, type QuestionType, type QuizOption, type QuizQuestion } from "../types.ts";
import { classifyDifficulty } from "./difficulty.ts";
import { hashString, randomOrder, seededRandom, shuffle, type Random } from "./random.ts";
import { capitalize, contentWords, editDistance, sharesWord, shortGloss } from "./textFeatures.ts";

/** The part of a dictionary entry the quiz reads. `SlangEntry` satisfies it. */
export interface QuizEntry {
  id: string;
  term: string;
  meaning: string;
  senses: ReadonlyArray<Pick<SlangSense, "meaning" | "context" | "examples">>;
  examples: readonly string[];
  category: CategoryId;
  partOfSpeech: string;
  status: string;
  offensiveness: string;
  standsFor?: string;
  synonyms: readonly string[];
  alternativeSpellings: readonly string[];
  abbreviations: readonly string[];
  sources: ReadonlyArray<{ name: string }>;
}

interface Features {
  entry: QuizEntry;
  tokens: string[];
  /** normalised term tokens joined by spaces, lowercase */
  key: string;
  gloss: string;
  /** content words of the whole meaning (all senses' first clauses are not mixed in) */
  words: Set<string>;
  glossLower: string;
  /** lowercase forms by which this entry may be known: term, alternative spellings, abbreviations, synonyms */
  aliases: Set<string>;
}

export interface BuildContext {
  features: Features[];
  byId: Map<string, Features>;
  /** How many quizzable entries share each short meaning (lowercase). A meaning shared by two entries cannot be asked as "which expression means …". */
  glossCount: Map<string, number>;
  skipped: Array<{ slangId: string; reason: string }>;
}

const EXCLUDED_OFFENSIVENESS = new Set(["offensive", "vulgar"]);
const EXCLUDED_POS = new Set(["emoji", "suffix"]);

export function createBuildContext(entries: readonly QuizEntry[]): BuildContext {
  const features: Features[] = [];
  const skipped: BuildContext["skipped"] = [];
  for (const entry of entries) {
    if (EXCLUDED_OFFENSIVENESS.has(entry.offensiveness)) {
      skipped.push({ slangId: entry.id, reason: `marked ${entry.offensiveness}` });
      continue;
    }
    if (EXCLUDED_POS.has(entry.partOfSpeech)) {
      skipped.push({ slangId: entry.id, reason: `${entry.partOfSpeech} entries are not quizzed` });
      continue;
    }
    const tokens = normalizeDictionaryTerm(entry.term);
    const gloss = shortGloss(entry.meaning);
    if (tokens.length === 0) {
      skipped.push({ slangId: entry.id, reason: "the term has no word tokens" });
      continue;
    }
    if (gloss.length < 3) {
      skipped.push({ slangId: entry.id, reason: "no usable meaning" });
      continue;
    }
    const aliases = new Set<string>([tokens.join(" "), ...entry.alternativeSpellings, ...entry.abbreviations, ...entry.synonyms].map((a) => normalizeDictionaryTerm(a).join(" ")).filter((a) => a !== ""));
    features.push({ entry, tokens, key: tokens.join(" "), gloss, words: contentWords(entry.meaning), glossLower: gloss.toLowerCase(), aliases });
  }
  const glossCount = new Map<string, number>();
  for (const f of features) glossCount.set(f.glossLower, (glossCount.get(f.glossLower) ?? 0) + 1);
  return { features, byId: new Map(features.map((f) => [f.entry.id, f])), glossCount, skipped };
}

/** True when the two entries are related by spelling or by a recorded synonym, so one cannot be a wrong answer for the other. */
function related(a: Features, b: Features): boolean {
  if (a.key === b.key) return true;
  for (const alias of a.aliases) if (b.aliases.has(alias)) return true;
  return false;
}

/** True when `candidate`'s meaning could also be taken as the answer for `target`. */
function glossConflict(target: Features, candidate: Features): boolean {
  if (candidate.glossLower === target.glossLower) return true;
  if (sharesWord(target.words, candidate.words)) return true;
  if (candidate.glossLower.includes(target.key) || target.glossLower.includes(candidate.key)) return true;
  return false;
}

/**
 * Picks three distractor entries for `target`. `text` gives the answer text a candidate would contribute;
 * `valid` adds question-specific rules. Returns null when fewer than three safe candidates exist.
 */
function pickDistractors(ctx: BuildContext, target: Features, correctText: string, text: (f: Features) => string | null, random: Random, exclude: ReadonlySet<string> = new Set(), valid: (f: Features) => boolean = () => true): Features[] | null {
  const lowerCorrect = correctText.toLowerCase();
  const found: Array<{ f: Features; text: string; penalty: number }> = [];
  for (const i of randomOrder(ctx.features.length, random)) {
    const f = ctx.features[i]!;
    if (f === target || exclude.has(f.entry.id) || related(target, f) || glossConflict(target, f) || !valid(f)) continue;
    const t = text(f);
    if (!t || t.toLowerCase() === lowerCorrect) continue;
    const penalty = Math.abs(t.length - correctText.length) + (f.entry.category === target.entry.category ? 25 : 0) + (f.entry.partOfSpeech === target.entry.partOfSpeech ? 12 : 0);
    found.push({ f, text: t, penalty });
    if (found.length >= 16) break;
  }
  found.sort((a, b) => a.penalty - b.penalty);
  const chosen: Array<{ f: Features; text: string }> = [];
  const seen = new Set<string>([lowerCorrect]);
  for (const c of found) {
    const lower = c.text.toLowerCase();
    if (seen.has(lower)) continue;
    seen.add(lower);
    chosen.push(c);
    if (chosen.length === 3) break;
  }
  return chosen.length === 3 ? chosen.map((c) => c.f) : null;
}

function makeOptions(id: string, correct: string, distractors: readonly string[]): { options: QuizOption[]; correctOptionId: OptionId } {
  const random = seededRandom(hashString(`options:${id}`));
  const order = shuffle([{ text: correct, correct: true }, ...distractors.map((text) => ({ text, correct: false }))], random);
  const options = order.map((o, i) => ({ id: OPTION_IDS[i]!, text: o.text }));
  return { options, correctOptionId: OPTION_IDS[order.findIndex((o) => o.correct)]! };
}

function sourceOf(entry: QuizEntry): string {
  return entry.sources[0]?.name ?? "SlangVerse dictionary";
}

const WORD_CHAR = /[\p{L}\p{N}]/u;

/** True when the sentence contains the term (or an alternative spelling) as a whole word or phrase. */
function sentenceWithTerm(entry: QuizEntry, example: string): boolean {
  const lower = example.toLowerCase();
  for (const form of [entry.term, ...entry.alternativeSpellings]) {
    const t = form.toLowerCase();
    if (t === "") continue;
    for (let at = lower.indexOf(t); at !== -1; at = lower.indexOf(t, at + 1)) {
      const before = at === 0 ? "" : lower[at - 1]!;
      const after = lower[at + t.length] ?? "";
      if (!(before && WORD_CHAR.test(before)) && !(after && WORD_CHAR.test(after))) return true;
    }
  }
  return false;
}

function finish(args: {
  id: string;
  type: QuestionType;
  f: Features;
  question: string;
  correct: string;
  distractors: string[];
  explanation: string;
  context?: string;
  contextual?: boolean;
}): QuizQuestion {
  const { options, correctOptionId } = makeOptions(args.id, args.correct, args.distractors);
  const entry = args.f.entry;
  return {
    id: args.id,
    slangId: entry.id,
    slangTerm: entry.term,
    difficulty: classifyDifficulty({ type: args.type, category: entry.category, status: entry.status, tokenCount: args.f.tokens.length, contextual: args.contextual }),
    category: entry.category,
    questionType: args.type,
    question: args.question,
    options,
    correctOptionId,
    explanation: args.explanation,
    ...(args.context !== undefined ? { context: args.context } : {}),
    source: sourceOf(entry),
  };
}

const quote = (text: string) => `“${text}”`;
const withExample = (entry: QuizEntry) => (entry.examples[0] ? ` Example: ${quote(entry.examples[0])}` : "");

/** term → meaning */
export function buildMeaning(ctx: BuildContext, f: Features): QuizQuestion | null {
  const id = `meaning-${f.entry.id}`;
  const d = pickDistractors(ctx, f, f.gloss, (x) => x.gloss, seededRandom(hashString(`d:${id}`)));
  if (!d) return null;
  return finish({ id, type: "meaning", f, question: `What does ${quote(f.entry.term)} mean?`, correct: f.gloss, distractors: d.map((x) => x.gloss), explanation: `${quote(f.entry.term)} means: ${f.entry.meaning}${withExample(f.entry)}` });
}

/** meaning → term */
export function buildRecognition(ctx: BuildContext, f: Features): QuizQuestion | null {
  const id = `recognition-${f.entry.id}`;
  if (f.gloss.length < 4) return null;
  if ((ctx.glossCount.get(f.glossLower) ?? 0) > 1) return null; // another entry means the same: two right answers
  const d = pickDistractors(ctx, f, f.entry.term, (x) => x.entry.term, seededRandom(hashString(`d:${id}`)), new Set(), (x) => x.entry.term.toLowerCase() !== f.entry.term.toLowerCase());
  if (!d) return null;
  return finish({ id, type: "recognition", f, question: `Which slang expression means ${quote(f.gloss)}?`, correct: f.entry.term, distractors: d.map((x) => x.entry.term), explanation: `${quote(f.entry.term)} means: ${f.entry.meaning}${withExample(f.entry)}` });
}

/** an example sentence → meaning in that sentence */
export function buildContext(ctx: BuildContext, f: Features): QuizQuestion | null {
  const example = f.entry.examples.find((e) => sentenceWithTerm(f.entry, e));
  if (!example) return null;
  const id = `context-${f.entry.id}-0`;
  const d = pickDistractors(ctx, f, f.gloss, (x) => x.gloss, seededRandom(hashString(`d:${id}`)));
  if (!d) return null;
  return finish({
    id,
    type: "context",
    f,
    question: `Read the sentence: ${quote(example)} What does ${quote(f.entry.term)} mean here?`,
    correct: f.gloss,
    distractors: d.map((x) => x.gloss),
    explanation: `In this sentence ${quote(f.entry.term)} means: ${f.entry.meaning}`,
    context: example,
  });
}

/** a labelled sense ("gaming", "South Asia", …) → meaning in that context; the entry's other senses are distractors */
export function buildLabelledContext(ctx: BuildContext, f: Features, senseIndex: number): QuizQuestion | null {
  const sense = f.entry.senses[senseIndex];
  if (!sense || !sense.context) return null;
  const correct = shortGloss(sense.meaning);
  if (correct.length < 3) return null;
  const id = `context-${f.entry.id}-${senseIndex}`;
  const own = f.entry.senses.filter((_, i) => i !== senseIndex).map((s) => shortGloss(s.meaning)).filter((g) => g.length >= 3 && g.toLowerCase() !== correct.toLowerCase());
  // The entry's other senses must be clearly different from this one, or the context would not decide the answer.
  const correctWords = contentWords(sense.meaning);
  if (own.some((g) => sharesWord(correctWords, contentWords(g)))) return null;
  const target: Features = { ...f, gloss: correct, glossLower: correct.toLowerCase(), words: contentWords(sense.meaning) };
  const others = pickDistractors(ctx, target, correct, (x) => x.gloss, seededRandom(hashString(`d:${id}`)), new Set([f.entry.id]));
  if (!others) return null;
  const distractors = [...own, ...others.map((x) => x.gloss)].slice(0, 3);
  if (distractors.length < 3 || own.length === 0) return null;
  return finish({
    id,
    type: "context",
    f,
    question: `In the context of ${quote(sense.context)}, what does ${quote(f.entry.term)} mean?`,
    correct,
    distractors,
    explanation: `In ${sense.context} contexts ${quote(f.entry.term)} means: ${sense.meaning} Its other meaning${own.length > 1 ? "s are" : " is"} listed in the dictionary entry.`,
    context: sense.context,
    contextual: true,
  });
}

/** abbreviation → what it stands for */
export function buildAbbreviation(ctx: BuildContext, f: Features): QuizQuestion | null {
  const full = f.entry.standsFor?.trim();
  if (!full || full.length < 3) return null;
  const id = `abbreviation-${f.entry.id}`;
  const expansion = capitalize(full);
  const fullWords = contentWords(full);
  const d = pickDistractors(
    ctx,
    f,
    expansion,
    (x) => (x.entry.standsFor ? capitalize(x.entry.standsFor.trim()) : null),
    seededRandom(hashString(`d:${id}`)),
    new Set(),
    (x) => !!x.entry.standsFor && !sharesWord(fullWords, contentWords(x.entry.standsFor)) && x.entry.standsFor.trim().toLowerCase() !== full.toLowerCase(),
  );
  if (!d) return null;
  return finish({ id, type: "abbreviation", f, question: `What does the abbreviation ${quote(f.entry.term)} stand for?`, correct: expansion, distractors: d.map((x) => capitalize(x.entry.standsFor!.trim())), explanation: `${quote(f.entry.term)} stands for ${quote(full)}. ${f.entry.meaning}` });
}

const firstTokenCache = new WeakMap<BuildContext, Map<string, Features[]>>();
function firstTokenIndex(ctx: BuildContext): Map<string, Features[]> {
  let index = firstTokenCache.get(ctx);
  if (!index) {
    index = new Map();
    for (const f of ctx.features) {
      const list = index.get(f.tokens[0]!);
      if (list) list.push(f);
      else index.set(f.tokens[0]!, [f]);
    }
    firstTokenCache.set(ctx, index);
  }
  return index;
}

const bucketCache = new WeakMap<Features[], Map<number, Features[]>>();
function lengthBuckets(singles: Features[]): Map<number, Features[]> {
  let buckets = bucketCache.get(singles);
  if (!buckets) {
    buckets = new Map();
    for (const f of singles) {
      const list = buckets.get(f.key.length);
      if (list) list.push(f);
      else buckets.set(f.key.length, [f]);
    }
    bucketCache.set(singles, buckets);
  }
  return buckets;
}

/** Look-alike partners: spelled almost the same, but a different expression. */
export function findLookalike(ctx: BuildContext, f: Features, singleTokens: Features[]): Features | null {
  let best: { p: Features; score: number } | null = null;
  const consider = (p: Features, score: number) => {
    if (p === f || related(f, p) || glossConflict(f, p)) return;
    if (!best || score < best.score || (score === best.score && p.entry.id < best.p.entry.id)) best = { p, score };
  };
  if (f.tokens.length === 1 && f.key.length >= 3) {
    const limit = f.key.length < 5 ? 1 : 2;
    const buckets = lengthBuckets(singleTokens);
    for (let length = f.key.length - limit; length <= f.key.length + limit; length++) {
      for (const p of buckets.get(length) ?? []) {
        if (p.key.length < 3) continue;
        // Cheap pre-filter (it can only drop candidates, never invent one): look-alikes share an end or their second letter.
        if (p.key[0] !== f.key[0] && p.key[p.key.length - 1] !== f.key[f.key.length - 1] && p.key[1] !== f.key[1]) continue;
        const dist = editDistance(f.key, p.key, limit);
        if (dist >= 1 && dist <= limit) consider(p, dist);
      }
    }
  } else if (f.tokens.length > 1) {
    for (const p of firstTokenIndex(ctx).get(f.tokens[0]!) ?? []) {
      if (p.tokens.length > 1 && p.key !== f.key) consider(p, 1 + Math.abs(p.tokens.length - f.tokens.length));
    }
  }
  return best ? (best as { p: Features }).p : null;
}

/** two look-alike expressions: which meaning belongs to the first? */
export function buildDistinction(ctx: BuildContext, f: Features, partner: Features): QuizQuestion | null {
  const id = `distinction-${f.entry.id}`;
  const rest = pickDistractors(ctx, f, f.gloss, (x) => x.gloss, seededRandom(hashString(`d:${id}`)), new Set([partner.entry.id]), (x) => !glossConflict(partner, x) || x.glossLower !== partner.glossLower);
  if (!rest) return null;
  const distractors = [partner.gloss, rest[0]!.gloss, rest[1]!.gloss];
  if (new Set(distractors.map((x) => x.toLowerCase())).size !== 3) return null;
  return finish({
    id,
    type: "distinction",
    f,
    question: `${quote(f.entry.term)} and ${quote(partner.entry.term)} look alike but mean different things. Which meaning belongs to ${quote(f.entry.term)}?`,
    correct: f.gloss,
    distractors,
    explanation: `${quote(f.entry.term)} means: ${f.entry.meaning} ${quote(partner.entry.term)} is a different expression: ${partner.entry.meaning}`,
  });
}

export interface BuiltQuestions {
  questions: QuizQuestion[];
  skipped: Array<{ slangId: string; reason: string }>;
}

/** Every question the dictionary supports. */
export function buildQuestions(entries: readonly QuizEntry[]): BuiltQuestions {
  const ctx = createBuildContext(entries);
  const skipped = [...ctx.skipped];
  const questions: QuizQuestion[] = [];
  const singles = ctx.features.filter((f) => f.tokens.length === 1);

  for (const f of ctx.features) {
    const made: Array<QuizQuestion | null> = [buildMeaning(ctx, f), buildRecognition(ctx, f), buildContext(ctx, f), buildAbbreviation(ctx, f)];
    f.entry.senses.forEach((sense, index) => {
      if (index > 0 && sense.context) made.push(buildLabelledContext(ctx, f, index));
    });
    const partner = findLookalike(ctx, f, singles);
    if (partner) made.push(buildDistinction(ctx, f, partner));
    const produced = made.filter((q): q is QuizQuestion => q !== null);
    if (produced.length === 0) skipped.push({ slangId: f.entry.id, reason: "no question could be built with safe distractors" });
    questions.push(...produced);
  }
  questions.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return { questions, skipped };
}

export { getCategory };
