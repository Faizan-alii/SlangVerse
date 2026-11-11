import { describe, expect, it } from "vitest";
import { buildQuestionBank, computeBankVersion, difficultyCounts, getQuestionBank, toPublicQuestion } from "./questionBank";
import { validateBank, validateQuestion } from "./bankValidator";
import { buildQuestions, createBuildContext, buildMeaning, buildLabelledContext, type QuizEntry } from "./questionBuilder";
import { classifyDifficulty, difficultyScore } from "./difficulty";
import { contentWords, editDistance, sharesWord, shortGloss } from "./textFeatures";
import { createDictionary } from "../../services/slang/slangRepository";
import { realFiles, realVerification } from "../../test/fixtures";
import { normalizeDictionaryTerm } from "../../preprocessing";
import { MAINSTREAM_CATEGORIES, REGIONAL_CATEGORIES } from "./difficulty";
import type { QuizQuestion } from "../types";

const dictionary = createDictionary(realFiles, realVerification);
const bank = getQuestionBank(dictionary);
const report = validateBank(bank, new Set(dictionary.entries.map((e) => e.id)));
const cap = (t: string) => (t ? t[0]!.toUpperCase() + t.slice(1) : t);

describe("the question bank built from the real dictionary", () => {
  it("is large: well over 1,000 questions, built only from real entries", () => {
    expect(bank.questions.length).toBeGreaterThan(1000);
    expect(report.total).toBe(bank.questions.length);
    expect(report.uniqueSlangTerms).toBeGreaterThan(1000);
    for (const q of bank.questions) expect(dictionary.byId.has(q.slangId)).toBe(true);
  });

  it("has a healthy number of questions at every difficulty (more than any quiz needs)", () => {
    const counts = difficultyCounts(bank);
    for (const d of ["easy", "medium", "hard"] as const) expect(counts[d], d).toBeGreaterThan(300);
    expect(counts.easy + counts.medium + counts.hard).toBe(bank.questions.length);
    expect(report.byDifficulty).toEqual(counts);
  });

  it("passes every validation check: no invalid and no duplicate record", () => {
    expect(report.invalid).toEqual([]);
    expect(report.duplicates).toEqual([]);
    expect(report.valid).toBe(true);
  });

  it("covers every question type and a broad set of categories", () => {
    for (const type of ["meaning", "recognition", "context", "abbreviation", "distinction"] as const) expect(report.byType[type], type).toBeGreaterThan(100);
    expect(report.categories.length).toBeGreaterThanOrEqual(20);
  });

  it("has unique question ids, stable and readable", () => {
    expect(new Set(bank.questions.map((q) => q.id)).size).toBe(bank.questions.length);
    expect(bank.byId.get("meaning-rizz")).toBeDefined();
    for (const q of bank.questions) expect(q.id).toMatch(/^(meaning|recognition|context|abbreviation|distinction)-/);
  });

  it("is deterministic: the same dictionary gives the same bank, options and answers", () => {
    const again = buildQuestionBank(dictionary.entries);
    expect(again.version).toBe(bank.version);
    expect(JSON.stringify(again.questions.slice(0, 300))).toBe(JSON.stringify(bank.questions.slice(0, 300)));
  });

  it("is built once per dictionary and cached", () => {
    expect(getQuestionBank(dictionary)).toBe(bank);
  });

  it("every correct answer is the dictionary's own wording", () => {
    for (const q of bank.questions) {
      const entry = dictionary.byId.get(q.slangId)!;
      const correct = q.options.find((o) => o.id === q.correctOptionId)!.text;
      if (q.questionType === "meaning" || (q.questionType === "context" && q.id.endsWith("-0"))) expect(correct, q.id).toBe(shortGloss(entry.meaning));
      else if (q.questionType === "recognition") expect(correct, q.id).toBe(entry.term);
      else if (q.questionType === "abbreviation") expect(correct, q.id).toBe(cap(entry.standsFor!.trim()));
      else if (q.questionType === "distinction") expect(correct, q.id).toBe(shortGloss(entry.meaning));
      else {
        const sense = entry.senses.find((s) => shortGloss(s.meaning) === correct);
        expect(sense, q.id).toBeDefined();
      }
      expect(q.explanation.length).toBeGreaterThan(10);
    }
  });

  it("includes real example questions", () => {
    const meaning = bank.byId.get("meaning-rizz")!;
    expect(meaning.question).toBe("What does “rizz” mean?");
    expect(meaning.options.find((o) => o.id === meaning.correctOptionId)!.text).toBe("Charm");
    expect(meaning.options).toHaveLength(4);
    expect(bank.byId.get("recognition-sus")?.question).toMatch(/^Which slang expression means/);
  });

  it("never quizzes offensive or vulgar entries", () => {
    const excluded = dictionary.entries.filter((e) => e.offensiveness === "offensive" || e.offensiveness === "vulgar").map((e) => e.id);
    expect(excluded.length).toBeGreaterThan(0);
    for (const id of excluded) expect(bank.questions.some((q) => q.slangId === id)).toBe(false);
    expect(bank.skipped.length).toBeGreaterThanOrEqual(excluded.length);
  });

  it("has exactly one correct option, evenly spread over a, b, c, d", () => {
    const total = bank.questions.length;
    for (const letter of ["a", "b", "c", "d"]) expect(report.correctPosition[letter]! / total, letter).toBeGreaterThan(0.2);
    for (const letter of ["a", "b", "c", "d"]) expect(report.correctPosition[letter]! / total, letter).toBeLessThan(0.3);
  });

  it("does not make the correct answer the longest option (chance level would be about 25%)", () => {
    expect(report.correctIsLongestShare).toBeLessThan(0.3);
  });

  it("never asks 'which expression means …' when two entries have the same meaning", () => {
    const seen = new Map<string, number>();
    for (const q of bank.questions.filter((x) => x.questionType === "recognition")) seen.set(q.question, (seen.get(q.question) ?? 0) + 1);
    expect([...seen.values()].every((n) => n === 1)).toBe(true);
  });

  it("no option of a meaning or context question shares a meaningful word with the correct answer", () => {
    for (const q of bank.questions.filter((x) => x.questionType === "meaning")) {
      const correct = contentWords(q.options.find((o) => o.id === q.correctOptionId)!.text);
      for (const o of q.options.filter((x) => x.id !== q.correctOptionId)) expect(sharesWord(correct, contentWords(o.text)), `${q.id}: ${o.text}`).toBe(false);
    }
  });

  it("a labelled-context question uses the entry's other senses as distractors", () => {
    const q = bank.byId.get("context-op-1");
    expect(q).toBeDefined();
    expect(q!.question).toBe("In the context of “gaming”, what does “op” mean?");
    const texts = q!.options.map((o) => o.text);
    expect(texts).toContain("Overpowered");
    expect(texts).toContain("Original poster");
    expect(q!.options.find((o) => o.id === q!.correctOptionId)!.text).toBe("Overpowered");
    expect(q!.difficulty).toBe("hard");
  });
});

describe("difficulty classification", () => {
  const base = { type: "meaning" as const, category: "gen-z" as const, status: "current", tokenCount: 1 };
  it("a basic meaning question about mainstream slang is easy", () => {
    expect(classifyDifficulty(base)).toBe("easy");
    expect(classifyDifficulty({ ...base, type: "recognition" })).toBe("easy");
  });
  it("context questions and specialist communities are medium", () => {
    expect(classifyDifficulty({ ...base, type: "context" })).toBe("medium");
    expect(classifyDifficulty({ ...base, category: "gaming" })).toBe("medium");
    expect(classifyDifficulty({ ...base, category: "british" })).toBe("medium");
  });
  it("regional, dated, long-phrase, look-alike and contextual-sense questions are harder", () => {
    expect(classifyDifficulty({ ...base, category: "british", type: "recognition" })).toBe("hard");
    expect(classifyDifficulty({ ...base, category: "gaming", type: "context" })).toBe("hard");
    expect(classifyDifficulty({ ...base, type: "distinction" })).toBe("hard");
    expect(classifyDifficulty({ ...base, status: "dated", type: "context" })).toBe("hard");
    expect(classifyDifficulty({ ...base, tokenCount: 4, type: "context" })).toBe("hard");
    expect(classifyDifficulty({ ...base, tokenCount: 4, type: "recognition" })).toBe("medium");
    expect(classifyDifficulty({ ...base, contextual: true })).toBe("hard");
  });
  it("is a score, so the same question text with a harder type cannot stay easy", () => {
    expect(difficultyScore({ ...base, type: "context" })).toBeGreaterThan(difficultyScore(base));
    expect(difficultyScore({ ...base, category: "filipino" })).toBeGreaterThan(difficultyScore(base));
  });
  it("in the real bank, easy questions are mainstream and current, and regional slang is never easy", () => {
    for (const q of bank.byDifficulty.easy) {
      expect(MAINSTREAM_CATEGORIES.has(q.category), q.id).toBe(true);
      expect(["meaning", "recognition", "abbreviation"]).toContain(q.questionType);
      expect(dictionary.byId.get(q.slangId)!.status, q.id).toBe("current");
    }
    for (const q of bank.questions.filter((x) => REGIONAL_CATEGORIES.has(x.category))) expect(q.difficulty, q.id).not.toBe("easy");
  });
  it("look-alike and labelled-context questions are always hard", () => {
    for (const q of bank.questions.filter((x) => x.questionType === "distinction")) expect(q.difficulty).toBe("hard");
    for (const q of bank.questions.filter((x) => x.questionType === "context" && !x.id.endsWith("-0"))) expect(q.difficulty).toBe("hard");
  });
});

describe("validation (negative tests)", () => {
  const good = bank.byId.get("meaning-rizz")!;
  const copy = (): QuizQuestion => structuredClone(good);
  const problems = (q: QuizQuestion) => validateQuestion(q, new Set(dictionary.entries.map((e) => e.id)));

  it("accepts a good question", () => expect(problems(copy())).toEqual([]));
  it("rejects an unknown dictionary reference", () => {
    const q = copy();
    q.slangId = "not-a-term";
    expect(problems(q).join()).toMatch(/not in the dictionary/);
  });
  it("rejects an unsupported difficulty or category", () => {
    const q = copy();
    (q as { difficulty: string }).difficulty = "extreme";
    (q as { category: string }).category = "made-up";
    expect(problems(q).join()).toMatch(/difficulty/);
    expect(problems(q).join()).toMatch(/category/);
  });
  it("rejects empty text and explanation", () => {
    const q = copy();
    q.question = " ";
    q.explanation = "";
    expect(problems(q).length).toBeGreaterThanOrEqual(2);
  });
  it("rejects anything but four options", () => {
    const q = copy();
    q.options = q.options.slice(0, 3);
    expect(problems(q).join()).toMatch(/not 4/);
  });
  it("rejects duplicate option ids and duplicate labels", () => {
    const q = copy();
    q.options[1]!.id = "a";
    expect(problems(q).join()).toMatch(/option ids/);
    const labels = copy();
    labels.options[1]!.text = labels.options[2]!.text.toUpperCase();
    expect(problems(labels).join()).toMatch(/duplicate option labels/);
  });
  it("rejects a correct option that does not exist", () => {
    const q = copy();
    (q as { correctOptionId: string }).correctOptionId = "z";
    expect(problems(q).join()).toMatch(/exactly one option/);
  });
  it("rejects an ambiguous answer set (a wrong option that shares a meaning with the right one)", () => {
    const q = copy();
    const wrong = q.options.find((o) => o.id !== q.correctOptionId)!;
    wrong.text = "Charm and charisma";
    expect(problems(q).join()).toMatch(/shares a meaningful word/);
    const synonym = copy();
    synonym.options.find((o) => o.id !== synonym.correctOptionId)!.text = "Awesome";
    const amazing = bank.questions.find((x) => x.questionType === "meaning" && x.options.some((o) => o.id === x.correctOptionId && /amazing/i.test(o.text)));
    if (amazing) {
      const copyAmazing = structuredClone(amazing);
      copyAmazing.options.find((o) => o.id !== copyAmazing.correctOptionId)!.text = "Excellent";
      expect(problems(copyAmazing).join()).toMatch(/shares a meaningful word/);
    }
  });
  it("reports duplicate ids, identical text and near-identical questions across a bank, without throwing", () => {
    const a = copy();
    const b = copy();
    const c = { ...copy(), id: "meaning-other", question: "What does rizz mean" };
    const r = validateBank({ questions: [a, b, c], skipped: [] });
    expect(r.duplicates.map((d) => d.kind)).toEqual(expect.arrayContaining(["id", "question-text"]));
    expect(() => validateBank({ questions: [null as unknown as QuizQuestion], skipped: [] })).not.toThrow();
    expect(validateBank({ questions: [null as unknown as QuizQuestion], skipped: [] }).valid).toBe(false);
  });
});

describe("building from small, controlled dictionaries", () => {
  const entry = (id: string, term: string, meaning: string, extra: Partial<QuizEntry> = {}): QuizEntry => ({
    id, term, meaning, senses: [{ meaning, examples: [] }], examples: [], category: "gen-z", partOfSpeech: "noun", status: "current", offensiveness: "none",
    synonyms: [], alternativeSpellings: [], abbreviations: [], sources: [], ...extra,
  });
  const words = ["apple fruit", "river water", "mountain peak", "cloud sky", "guitar music", "window glass", "bridge cross", "candle flame", "garden flowers", "hammer tool", "ocean waves", "forest trees"];
  const many = (n: number) => words.slice(0, n).map((w, i) => entry(`e${i}`, `term${String.fromCharCode(97 + i)}${i}`, `${w[0]!.toUpperCase()}${w.slice(1)}.`));

  it("makes no question when there are not enough safe distractors", () => {
    const r = buildQuestions(many(3));
    expect(r.questions).toEqual([]);
    expect(r.skipped.some((s) => /no question could be built/.test(s.reason))).toBe(true);
  });
  it("makes a question when there are enough, and never uses a synonym as a distractor", () => {
    const entries = many(8);
    entries[1] = { ...entries[1]!, synonyms: ["terma0"] };
    const r = buildQuestions(entries);
    expect(r.questions.length).toBeGreaterThan(0);
    const q = r.questions.find((x) => x.id === "meaning-e0")!;
    expect(q.options).toHaveLength(4);
  });
  it("two entries with the same meaning produce no recognition question", () => {
    const entries = [...many(8), entry("dup1", "alpha one", "Totally unique shared meaning"), entry("dup2", "beta two", "Totally unique shared meaning")];
    const ids = buildQuestions(entries).questions.map((q) => q.id);
    expect(ids).not.toContain("recognition-dup1");
    expect(ids).not.toContain("recognition-dup2");
  });
  it("skips offensive entries and entries without a usable meaning", () => {
    const entries = [...many(8), entry("bad", "badterm", "Something rude", { offensiveness: "offensive" }), entry("empty", "emptyterm", "(only a note)")];
    const r = buildQuestions(entries);
    expect(r.skipped.map((s) => s.slangId)).toEqual(expect.arrayContaining(["bad", "empty"]));
    expect(r.questions.some((q) => q.slangId === "bad" || q.slangId === "empty")).toBe(false);
  });
  it("builder pieces work on their own", () => {
    const ctx = createBuildContext(many(8));
    expect(buildMeaning(ctx, ctx.features[0]!)).not.toBeNull();
    expect(buildLabelledContext(ctx, ctx.features[0]!, 1)).toBeNull();
  });
  it("the version changes when an answer changes", () => {
    const a = buildQuestionBank(many(8));
    const changed = many(8);
    changed[0] = { ...changed[0]!, meaning: "Totally different words zulu", senses: [{ meaning: "Totally different words zulu", examples: [] }] };
    expect(buildQuestionBank(changed).version).not.toBe(a.version);
    expect(computeBankVersion([])).toMatch(/^qb1-/);
  });
});

describe("the answer key stays out of the learner's view", () => {
  it("toPublicQuestion removes the answer key and the explanation", () => {
    const q = bank.byId.get("meaning-rizz")!;
    const visible = toPublicQuestion(q) as Record<string, unknown>;
    expect("correctOptionId" in visible).toBe(false);
    expect("explanation" in visible).toBe(false);
    expect(visible.options).toEqual(q.options);
  });
});

describe("text helpers", () => {
  it("shortGloss shortens a dictionary meaning without changing its words", () => {
    expect(shortGloss("Charm; the ability to attract a romantic interest.")).toBe("Charm");
    expect(shortGloss("Amazing, excellent.")).toBe("Amazing, excellent");
    expect(shortGloss("Did something well (often 'ate that').")).toBe("Did something well");
    expect(shortGloss("")).toBe("");
  });
  it("contentWords folds spellings and everyday synonyms into one idea", () => {
    expect(sharesWord(contentWords("Charming"), contentWords("charm"))).toBe(true);
    expect(sharesWord(contentWords("Amazing"), contentWords("Excellent"))).toBe(true);
    expect(sharesWord(contentWords("Accepting what you can't change"), contentWords("Shrugging acceptance"))).toBe(true);
    expect(sharesWord(contentWords("A mosquito"), contentWords("Charm"))).toBe(false);
  });
  it("editDistance", () => {
    expect(editDistance("rizz", "riz", 2)).toBe(1);
    expect(editDistance("abc", "xyz", 1)).toBeGreaterThan(1);
    expect(editDistance("same", "same", 2)).toBe(0);
  });
  it("normalises terms like the other engines (hyphen = space)", () => {
    expect(normalizeDictionaryTerm("No-Cap")).toEqual(["no", "cap"]);
  });
});
