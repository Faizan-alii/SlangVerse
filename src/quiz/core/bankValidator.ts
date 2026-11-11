/**
 * Validation and report for the question bank. Never throws: a bad record is reported, not fatal.
 *
 * Per question: unique id; a valid dictionary reference (when the entries are given); a supported difficulty and
 * category; non-empty question and explanation; exactly four options with unique ids and unique labels; exactly one
 * correct option that exists; and no ambiguous answer set (no distractor shares a meaningful word with the correct
 * answer, except among a term's own labelled senses).
 * Across the bank: identical question text, and questions that only differ in punctuation or quoting.
 */
import { CATEGORY_IDS } from "../../data/slang/slang.categories.ts";
import { DIFFICULTIES, OPTION_IDS, type Difficulty, type QuestionBank, type QuestionType, type QuizQuestion } from "../types.ts";
import { contentWords, sharesWord } from "./textFeatures.ts";

export interface InvalidRecord {
  id: string;
  problems: string[];
}

export interface DuplicateGroup {
  kind: "id" | "question-text" | "near-identical";
  ids: string[];
  detail: string;
}

export interface BankReport {
  total: number;
  byDifficulty: Record<Difficulty, number>;
  byType: Record<QuestionType, number>;
  byDifficultyAndType: Record<Difficulty, Partial<Record<QuestionType, number>>>;
  uniqueSlangTerms: number;
  categories: string[];
  categoryCounts: Record<string, number>;
  invalid: InvalidRecord[];
  duplicates: DuplicateGroup[];
  /** How often the correct option is at each position a to d. */
  correctPosition: Record<string, number>;
  /** Share of questions whose correct answer is strictly the longest option. */
  correctIsLongestShare: number;
  skippedEntries: number;
  valid: boolean;
}

const normalize = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

export function validateQuestion(q: QuizQuestion, knownEntryIds?: ReadonlySet<string>): string[] {
  const problems: string[] = [];
  if (typeof q.id !== "string" || q.id === "") problems.push("missing id");
  if (knownEntryIds && !knownEntryIds.has(q.slangId)) problems.push(`slangId "${q.slangId}" is not in the dictionary`);
  if (!DIFFICULTIES.includes(q.difficulty)) problems.push(`unsupported difficulty "${q.difficulty}"`);
  if (!CATEGORY_IDS.has(q.category)) problems.push(`unsupported category "${q.category}"`);
  if (typeof q.question !== "string" || q.question.trim() === "") problems.push("empty question text");
  if (typeof q.explanation !== "string" || q.explanation.trim() === "") problems.push("empty explanation");
  if (typeof q.slangTerm !== "string" || q.slangTerm.trim() === "") problems.push("missing slang term");

  const options = Array.isArray(q.options) ? q.options : [];
  if (options.length !== 4) problems.push(`has ${options.length} options, not 4`);
  const ids = options.map((o) => o.id);
  if (new Set(ids).size !== ids.length || ids.some((id, i) => id !== OPTION_IDS[i])) problems.push("option ids are not unique a, b, c, d");
  if (options.some((o) => typeof o.text !== "string" || o.text.trim() === "")) problems.push("an option is empty");
  const labels = options.map((o) => normalize(o.text ?? ""));
  if (new Set(labels).size !== labels.length) problems.push("duplicate option labels");
  const correct = options.filter((o) => o.id === q.correctOptionId);
  if (correct.length !== 1) problems.push("the correct option does not reference exactly one option");

  if (correct.length === 1 && q.questionType !== "recognition") {
    // Ambiguity: a wrong option that shares a meaningful word with the right one could also be defended.
    const right = contentWords(correct[0]!.text);
    for (const o of options) {
      if (o.id === q.correctOptionId) continue;
      if (q.questionType === "abbreviation") continue; // expansions are compared by the builder
      if (sharesWord(right, contentWords(o.text))) problems.push(`option ${o.id} shares a meaningful word with the correct answer`);
    }
  }
  return problems;
}

export function validateBank(bank: Pick<QuestionBank, "questions" | "skipped">, knownEntryIds?: ReadonlySet<string>): BankReport {
  const invalid: InvalidRecord[] = [];
  const duplicates: DuplicateGroup[] = [];
  const byDifficulty: Record<Difficulty, number> = { easy: 0, medium: 0, hard: 0 };
  const byType: Record<QuestionType, number> = { meaning: 0, recognition: 0, context: 0, abbreviation: 0, distinction: 0 };
  const byDifficultyAndType: BankReport["byDifficultyAndType"] = { easy: {}, medium: {}, hard: {} };
  const categoryCounts: Record<string, number> = {};
  const correctPosition: Record<string, number> = { a: 0, b: 0, c: 0, d: 0 };
  let longest = 0;
  const seenIds = new Map<string, string[]>();
  const seenText = new Map<string, string[]>();
  const seenNear = new Map<string, string[]>();

  for (const q of bank.questions) {
    if (typeof q !== "object" || q === null) {
      invalid.push({ id: "(invalid record)", problems: ["the record is not an object"] });
      continue;
    }
    let problems: string[];
    try {
      problems = validateQuestion(q, knownEntryIds);
    } catch (error) {
      problems = [`could not be checked: ${error instanceof Error ? error.message : String(error)}`];
    }
    if (problems.length > 0) invalid.push({ id: q.id, problems });

    if (q.difficulty in byDifficulty) byDifficulty[q.difficulty]++;
    if (q.questionType in byType) byType[q.questionType]++;
    if (q.difficulty in byDifficultyAndType) byDifficultyAndType[q.difficulty][q.questionType] = (byDifficultyAndType[q.difficulty][q.questionType] ?? 0) + 1;
    categoryCounts[q.category] = (categoryCounts[q.category] ?? 0) + 1;
    if (q.correctOptionId in correctPosition) correctPosition[q.correctOptionId]!++;
    const lengths = (q.options ?? []).map((o) => o.text?.length ?? 0);
    const correctLength = q.options?.find((o) => o.id === q.correctOptionId)?.text.length ?? 0;
    if (lengths.length === 4 && correctLength > Math.max(...lengths.filter((_, i) => q.options[i]!.id !== q.correctOptionId))) longest++;

    (seenIds.get(q.id) ?? seenIds.set(q.id, []).get(q.id)!).push(q.id);
    const textKey = `${q.question}`;
    (seenText.get(textKey) ?? seenText.set(textKey, []).get(textKey)!).push(q.id);
    const nearKey = `${normalize(q.question)}|${normalize(q.options?.find((o) => o.id === q.correctOptionId)?.text ?? "")}`;
    (seenNear.get(nearKey) ?? seenNear.set(nearKey, []).get(nearKey)!).push(q.id);
  }

  for (const [id, ids] of seenIds) if (ids.length > 1) duplicates.push({ kind: "id", ids, detail: `id ${id} occurs ${ids.length} times` });
  for (const [text, ids] of seenText) if (ids.length > 1) duplicates.push({ kind: "question-text", ids, detail: `identical question text: ${text.slice(0, 80)}` });
  const reportedPairs = new Set(duplicates.flatMap((d) => d.ids));
  for (const [, ids] of seenNear) if (ids.length > 1 && !ids.every((id) => reportedPairs.has(id))) duplicates.push({ kind: "near-identical", ids, detail: "same text and answer apart from punctuation or quoting" });

  const total = bank.questions.length;
  return {
    total,
    byDifficulty,
    byType,
    byDifficultyAndType,
    uniqueSlangTerms: new Set(bank.questions.filter((q) => typeof q === "object" && q !== null).map((q) => q.slangId)).size,
    categories: Object.keys(categoryCounts).sort(),
    categoryCounts,
    invalid,
    duplicates,
    correctPosition,
    correctIsLongestShare: total === 0 ? 0 : longest / total,
    skippedEntries: bank.skipped.length,
    valid: invalid.length === 0 && duplicates.length === 0,
  };
}
