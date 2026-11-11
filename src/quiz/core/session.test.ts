import { describe, expect, it } from "vitest";
import { generateSession, selectQuestions, startError, availableCount, estimateMinutes } from "./sessionGenerator";
import { scoreAnswers, percentageOf, gradeFor, secondsBetween, GRADE_MESSAGE } from "./scoring";
import { quizReducer, unansweredCount, type QuizState } from "./sessionReducer";
import { loadRecent, loadSession, rememberQuestions, saveSession, validateStoredSession, QUIZ_RECENT_KEY, QUIZ_SESSION_KEY, RECENT_LIMIT } from "./sessionStorage";
import { getQuestionBank } from "./questionBank";
import { seededRandom, shuffle } from "./random";
import { createDictionary } from "../../services/slang/slangRepository";
import { realFiles, realVerification } from "../../test/fixtures";
import type { StorageLike } from "../../storage/safeStorage";
import { DIFFICULTIES, QUESTION_COUNTS, OPTION_IDS, type Difficulty, type OptionId, type QuestionBank, type QuizQuestion, type QuizSession } from "../types";

const dictionary = createDictionary(realFiles, realVerification);
const bank = getQuestionBank(dictionary);

function memoryStorage(initial: Record<string, string> = {}): StorageLike & { data: Map<string, string>; writes: number } {
  const data = new Map(Object.entries(initial));
  const storage = {
    data,
    writes: 0,
    getItem: (k: string) => data.get(k) ?? null,
    setItem(k: string, v: string) {
      storage.writes++;
      data.set(k, v);
    },
    removeItem: (k: string) => void data.delete(k),
  };
  return storage;
}

/** A tiny synthetic bank for controlled tests. */
function tinyBank(perDifficulty: number, termsPerQuestion = 1): QuestionBank {
  const questions: QuizQuestion[] = [];
  for (const d of DIFFICULTIES) {
    for (let i = 0; i < perDifficulty; i++) {
      questions.push({
        id: `q-${d}-${i}`, slangId: `term-${d}-${Math.floor(i / termsPerQuestion)}`, slangTerm: "t", difficulty: d, category: "gen-z", questionType: "meaning", question: `Q ${d} ${i}`,
        options: OPTION_IDS.map((id, n) => ({ id, text: `opt ${id} ${n}` })), correctOptionId: "a", explanation: "because", source: "test",
      });
    }
  }
  const byDifficulty = { easy: questions.filter((q) => q.difficulty === "easy"), medium: questions.filter((q) => q.difficulty === "medium"), hard: questions.filter((q) => q.difficulty === "hard") };
  return { questions, byId: new Map(questions.map((q) => [q.id, q])), byDifficulty, version: "tiny-1", skipped: [] };
}

const generate = (config: { difficulty: Difficulty; count: 10 | 20 | 30 }, seed: number, recent: string[] = []) => {
  const r = generateSession(bank, config, { random: seededRandom(seed), recentIds: recent });
  if (!r.ok) throw new Error(r.error.message);
  return r.session;
};

describe("question count", () => {
  it.each(QUESTION_COUNTS)("a %i-question quiz has exactly %i questions, for every difficulty", (count) => {
    for (const difficulty of DIFFICULTIES) {
      const s = generate({ difficulty, count }, count * 7);
      expect(s.questionIds).toHaveLength(count);
      expect(s.config).toEqual({ difficulty, count });
    }
  });

  it("refuses to start when the difficulty has too few questions: no silent reduction, no mixing", () => {
    const small = tinyBank(12);
    expect(startError(small, { difficulty: "easy", count: 20 })).toMatchObject({ kind: "insufficient", available: 12, requested: 20 });
    const r = generateSession(small, { difficulty: "easy", count: 20 });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error.message).toMatch(/only 12 unique easy questions/);
      expect(r.error.message).toMatch(/20-question quiz cannot be made/);
    }
    // 12 easy + 12 medium + 12 hard would be 36, but the other difficulties are never used to fill the gap.
    expect(generateSession(small, { difficulty: "easy", count: 10 }).ok).toBe(true);
  });

  it("availableCount reports the real count", () => {
    expect(availableCount(bank, "hard")).toBe(bank.byDifficulty.hard.length);
    expect(startError(bank, { difficulty: "easy", count: 30 })).toBeNull();
  });

  it("estimates reading time from the real question text", () => {
    const minutes = estimateMinutes(bank.byDifficulty.easy.slice(0, 20));
    expect(minutes).toBeGreaterThanOrEqual(1);
    expect(minutes).toBeLessThan(10);
  });
});

describe("difficulty", () => {
  it("easy, medium and hard sessions contain only questions of that difficulty from the eligible bank", () => {
    for (const difficulty of DIFFICULTIES) {
      for (let seed = 1; seed <= 5; seed++) {
        for (const id of generate({ difficulty, count: 30 }, seed).questionIds) {
          const q = bank.byId.get(id)!;
          expect(q, id).toBeDefined();
          expect(q.difficulty).toBe(difficulty);
        }
      }
    }
  });
});

describe("duplicate prevention", () => {
  const hasDuplicates = (s: QuizSession) => new Set(s.questionIds).size !== s.questionIds.length;

  it("no question id appears twice in any session (every size, every difficulty, many sessions)", () => {
    let checked = 0;
    for (const difficulty of DIFFICULTIES) {
      for (const count of QUESTION_COUNTS) {
        for (let seed = 1; seed <= 40; seed++) {
          const s = generate({ difficulty, count }, seed * 31 + count);
          expect(hasDuplicates(s), `${difficulty} ${count} seed ${seed}`).toBe(false);
          checked++;
        }
      }
    }
    expect(checked).toBe(360);
  });

  it("no duplicate with the default (crypto) random source either", () => {
    for (const difficulty of DIFFICULTIES) {
      for (const count of QUESTION_COUNTS) {
        const r = generateSession(bank, { difficulty, count });
        expect(r.ok).toBe(true);
        if (r.ok) expect(hasDuplicates(r.session)).toBe(false);
      }
    }
  });

  it("consecutive sessions and restarts: every session is internally duplicate-free and prefers unseen questions", () => {
    const config = { difficulty: "medium" as const, count: 20 as const };
    let recent: string[] = [];
    const used: string[][] = [];
    for (let i = 0; i < 6; i++) {
      const s = generate(config, 100 + i, recent);
      expect(hasDuplicates(s)).toBe(false);
      used.push(s.questionIds);
      recent = [...recent, ...s.questionIds];
    }
    // The pool is far larger than 6 × 20, so no question repeats across these sessions.
    expect(new Set(used.flat()).size).toBe(used.flat().length);
  });

  it("a restart with the same config gives a fresh set when enough alternatives exist", () => {
    const first = generate({ difficulty: "hard", count: 30 }, 5);
    const again = generate({ difficulty: "hard", count: 30 }, 5, first.questionIds);
    expect(again.questionIds.filter((id) => first.questionIds.includes(id))).toEqual([]);
  });

  it("when the pool is too small for a fresh set, it reuses only what it must, still without repeats", () => {
    const small = tinyBank(12);
    const first = generateSession(small, { difficulty: "easy", count: 10 }, { random: seededRandom(1) });
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const second = generateSession(small, { difficulty: "easy", count: 10 }, { random: seededRandom(2), recentIds: first.session.questionIds });
    expect(second.ok).toBe(true);
    if (!second.ok) return;
    expect(new Set(second.session.questionIds).size).toBe(10);
    // 12 easy questions, 10 recent: the 2 unseen ones must be in the new quiz, and only 8 are reused.
    const unseen = small.byDifficulty.easy.map((q) => q.id).filter((id) => !first.session.questionIds.includes(id));
    for (const id of unseen) expect(second.session.questionIds).toContain(id);
  });

  it("prefers different slang terms within one session when possible", () => {
    const s = generate({ difficulty: "easy", count: 30 }, 77);
    const terms = s.questionIds.map((id) => bank.byId.get(id)!.slangId);
    expect(new Set(terms).size).toBe(terms.length);
  });

  it("still fills the quiz when terms must repeat (two questions per term), never repeating a question id", () => {
    const small = tinyBank(24, 2); // 12 distinct terms per difficulty, 24 questions
    const s = generateSession(small, { difficulty: "easy", count: 20 }, { random: seededRandom(9) });
    expect(s.ok).toBe(true);
    if (s.ok) {
      expect(s.session.questionIds).toHaveLength(20);
      expect(new Set(s.session.questionIds).size).toBe(20);
    }
  });

  it("selectQuestions never returns more than the pool allows and never repeats", () => {
    const pool = tinyBank(5).byDifficulty.easy;
    const picked = selectQuestions(pool, 5, seededRandom(3));
    expect(new Set(picked.map((q) => q.id)).size).toBe(5);
  });

  it("the questions come from the eligible bank and are fixed in the session (ids only, no answer key)", () => {
    const s = generate({ difficulty: "easy", count: 10 }, 12);
    expect(JSON.stringify(s)).not.toContain("correctOptionId");
    expect(JSON.stringify(s)).not.toContain("explanation");
    expect(Object.keys(s.answers)).toEqual([]);
    expect(s.status).toBe("active");
    expect(s.bankVersion).toBe(bank.version);
  });
});

describe("randomisation", () => {
  it("different seeds give different questions and different orders", () => {
    const a = generate({ difficulty: "easy", count: 20 }, 1).questionIds;
    const b = generate({ difficulty: "easy", count: 20 }, 2).questionIds;
    expect(a).not.toEqual(b);
    expect(new Set([...a, ...b]).size).toBeGreaterThan(30);
  });

  it("the same seed is reproducible (random source is injected)", () => {
    expect(generate({ difficulty: "hard", count: 10 }, 42).questionIds).toEqual(generate({ difficulty: "hard", count: 10 }, 42).questionIds);
  });

  it("Fisher–Yates is unbiased: every permutation of 3 items is equally likely", () => {
    const random = seededRandom(2026);
    const counts = new Map<string, number>();
    const runs = 12000;
    for (let i = 0; i < runs; i++) {
      const key = shuffle(["a", "b", "c"], random).join("");
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    expect(counts.size).toBe(6);
    for (const n of counts.values()) expect(Math.abs(n / runs - 1 / 6)).toBeLessThan(0.02);
  });

  it("shuffle does not modify its input and keeps every item", () => {
    const input = [1, 2, 3, 4, 5, 6];
    const out = shuffle(input, seededRandom(5));
    expect(input).toEqual([1, 2, 3, 4, 5, 6]);
    expect([...out].sort()).toEqual(input);
  });

  it("selection never uses random-sort (a biased shuffle) anywhere in the quiz code", () => {
    const files = import.meta.glob(["/src/quiz/**/*.ts", "/src/hooks/useQuizSession.ts", "/src/components/quiz/*.tsx", "!/src/quiz/**/*.test.ts"], { query: "?raw", import: "default", eager: true }) as Record<string, string>;
    const code = Object.values(files).join("\n").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
    expect(Object.keys(files).length).toBeGreaterThan(8);
    expect(code).not.toMatch(/sort\(\s*\(\s*\)\s*=>\s*Math\.random\(\)/);
    expect(code).not.toMatch(/Math\.random\(\)\s*-\s*0\.5/);
  });

  it("randomness is used when a session is generated, not while rendering", () => {
    const files = import.meta.glob(["/src/components/quiz/*.tsx", "/src/pages/Quiz/*.tsx"], { query: "?raw", import: "default", eager: true }) as Record<string, string>;
    for (const [path, code] of Object.entries(files)) expect(code, path).not.toMatch(/Math\.random|shuffle\(|getRandomValues/);
  });
});

describe("scoring", () => {
  const session = generate({ difficulty: "easy", count: 10 }, 3);
  const key = (id: string) => bank.byId.get(id)!.correctOptionId;
  const wrong = (id: string): OptionId => OPTION_IDS.find((o) => o !== key(id))!;
  const score = (answers: Record<string, OptionId>) => scoreAnswers(bank, session.questionIds, answers, "2026-01-01T00:00:00.000Z", "2026-01-01T00:02:05.000Z");

  it("all correct: 10 of 10, 100 %", () => {
    const r = score(Object.fromEntries(session.questionIds.map((id) => [id, key(id)])));
    expect(r).toMatchObject({ total: 10, correct: 10, incorrect: 0, unanswered: 0, percentage: 100, grade: "excellent", secondsTaken: 125 });
  });
  it("all incorrect: 0 of 10, 0 %", () => {
    const r = score(Object.fromEntries(session.questionIds.map((id) => [id, wrong(id)])));
    expect(r).toMatchObject({ total: 10, correct: 0, incorrect: 10, unanswered: 0, percentage: 0, grade: "poor" });
  });
  it("mixed answers and unanswered questions: unanswered earn nothing and are not counted as wrong", () => {
    const answers: Record<string, OptionId> = {};
    session.questionIds.slice(0, 4).forEach((id) => (answers[id] = key(id)));
    session.questionIds.slice(4, 6).forEach((id) => (answers[id] = wrong(id)));
    const r = score(answers);
    expect(r).toMatchObject({ total: 10, correct: 4, incorrect: 2, unanswered: 4, percentage: 40 });
    expect(r.correct + r.incorrect + r.unanswered).toBe(r.total);
    expect(r.outcomes.filter((o) => o.selectedOptionId === null)).toHaveLength(4);
    expect(r.outcomes[0]).toMatchObject({ isCorrect: true, correctOptionId: key(session.questionIds[0]!) });
  });
  it("no answers at all: 0 correct, everything unanswered", () => {
    expect(score({})).toMatchObject({ correct: 0, incorrect: 0, unanswered: 10, percentage: 0 });
  });
  it("percentage is correct / total × 100 using the questions of this session", () => {
    expect(percentageOf(24, 30)).toBe(80);
    expect(percentageOf(1, 3)).toBe(33.3);
    expect(percentageOf(7, 20)).toBe(35);
  });
  it("protects against zero questions", () => {
    expect(percentageOf(0, 0)).toBe(0);
    expect(percentageOf(3, 0)).toBe(0);
    expect(scoreAnswers(bank, [], {}, "2026-01-01T00:00:00Z", "2026-01-01T00:00:01Z")).toMatchObject({ total: 0, correct: 0, percentage: 0 });
  });
  it("grades by fixed thresholds and has a message for each", () => {
    expect([gradeFor(100), gradeFor(90), gradeFor(89.9), gradeFor(70), gradeFor(69.9), gradeFor(50), gradeFor(49.9), gradeFor(0)]).toEqual(["excellent", "excellent", "good", "good", "fair", "fair", "poor", "poor"]);
    for (const g of ["excellent", "good", "fair", "poor"] as const) expect(GRADE_MESSAGE[g].length).toBeGreaterThan(10);
  });
  it("time taken is never negative or invalid", () => {
    expect(secondsBetween("2026-01-01T00:00:10Z", "2026-01-01T00:00:00Z")).toBe(0);
    expect(secondsBetween("nope", "also nope")).toBe(0);
  });
  it("refuses to score a session that refers to a question missing from the bank", () => {
    expect(() => scoreAnswers(bank, ["no-such-question"], {}, "2026-01-01T00:00:00Z", "2026-01-01T00:00:01Z")).toThrow(/not in the question bank/);
  });
});

describe("session reducer", () => {
  const start = generate({ difficulty: "easy", count: 10 }, 21);
  const begin = (): QuizState => quizReducer(null, { type: "START", session: start });
  const key = (id: string) => bank.byId.get(id)!.correctOptionId;

  it("changing an answer never changes the questions; going back shows the same question and answer", () => {
    let s = begin()!;
    const first = s.questionIds[0]!;
    s = quizReducer(s, { type: "ANSWER", questionId: first, optionId: "b" })!;
    s = quizReducer(s, { type: "NEXT" })!;
    s = quizReducer(s, { type: "NEXT" })!;
    s = quizReducer(s, { type: "PREV" })!;
    s = quizReducer(s, { type: "PREV" })!;
    expect(s.currentIndex).toBe(0);
    expect(s.answers[first]).toBe("b");
    s = quizReducer(s, { type: "ANSWER", questionId: first, optionId: "c" })!;
    expect(s.answers[first]).toBe("c");
    expect(s.questionIds).toEqual(start.questionIds);
  });
  it("Next and Previous stay inside the quiz; GO clamps", () => {
    let s = begin()!;
    expect(quizReducer(s, { type: "PREV" })).toBe(s);
    s = quizReducer(s, { type: "GO", index: 99 })!;
    expect(s.currentIndex).toBe(9);
    expect(quizReducer(s, { type: "NEXT" })).toBe(s);
    expect(quizReducer(s, { type: "GO", index: -5 })!.currentIndex).toBe(0);
  });
  it("ignores answers for questions that are not in this session or options that do not exist", () => {
    const s = begin()!;
    expect(quizReducer(s, { type: "ANSWER", questionId: "nope", optionId: "a" })).toBe(s);
    expect(quizReducer(s, { type: "ANSWER", questionId: s.questionIds[0]!, optionId: "z" as OptionId })).toBe(s);
  });
  it("counts unanswered questions", () => {
    let s = begin()!;
    expect(unansweredCount(s)).toBe(10);
    s = quizReducer(s, { type: "ANSWER", questionId: s.questionIds[0]!, optionId: "a" })!;
    expect(unansweredCount(s)).toBe(9);
  });
  it("submits once: the score is calculated a single time and answers are locked", () => {
    let s = begin()!;
    s.questionIds.slice(0, 7).forEach((id) => (s = quizReducer(s, { type: "ANSWER", questionId: id, optionId: key(id) })!));
    const submitted = quizReducer(s, { type: "SUBMIT", bank, at: "2026-03-01T10:00:00.000Z" })!;
    expect(submitted.status).toBe("submitted");
    expect(submitted.result).toMatchObject({ total: 10, correct: 7, unanswered: 3, percentage: 70 });
    expect(submitted.submittedAt).toBe("2026-03-01T10:00:00.000Z");
    // A second submit, or a late answer, changes nothing (same object).
    expect(quizReducer(submitted, { type: "SUBMIT", bank, at: "2026-03-01T11:00:00.000Z" })).toBe(submitted);
    expect(quizReducer(submitted, { type: "ANSWER", questionId: s.questionIds[8]!, optionId: "a" })).toBe(submitted);
  });
  it("CLOSE returns to the setup state, and actions before a start do nothing", () => {
    expect(quizReducer(begin(), { type: "CLOSE" })).toBeNull();
    expect(quizReducer(null, { type: "NEXT" })).toBeNull();
    expect(quizReducer(null, { type: "SUBMIT", bank, at: "x" })).toBeNull();
  });
});

describe("persistence", () => {
  const config = { difficulty: "medium" as const, count: 20 as const };

  it("a saved active session is restored exactly: same questions, same order, same answers (page refresh)", () => {
    const storage = memoryStorage();
    let s = generate(config, 8);
    s = quizReducer(s, { type: "ANSWER", questionId: s.questionIds[3]!, optionId: "d" })!;
    s = quizReducer(s, { type: "GO", index: 5 })!;
    expect(saveSession(storage, s)).toBe(true);
    const outcome = loadSession(storage, bank);
    expect(outcome.kind).toBe("restored");
    if (outcome.kind === "restored") {
      expect(outcome.session.questionIds).toEqual(s.questionIds);
      expect(outcome.session.answers).toEqual({ [s.questionIds[3]!]: "d" });
      expect(outcome.session.currentIndex).toBe(5);
      expect(new Set(outcome.session.questionIds).size).toBe(20);
    }
  });

  it("a submitted session is restored with its result", () => {
    const storage = memoryStorage();
    let s = quizReducer(null, { type: "START", session: generate(config, 9) })!;
    s = quizReducer(s, { type: "SUBMIT", bank, at: new Date().toISOString() })!;
    saveSession(storage, s);
    const outcome = loadSession(storage, bank);
    expect(outcome.kind).toBe("restored");
    if (outcome.kind === "restored") expect(outcome.session.result).toMatchObject({ total: 20, correct: 0, unanswered: 20 });
  });

  it("returns none when nothing is saved or storage is unavailable", () => {
    expect(loadSession(memoryStorage(), bank)).toEqual({ kind: "none" });
    expect(loadSession(null, bank)).toEqual({ kind: "none" });
  });

  it("discards damaged or inconsistent sessions with a reason, and never silently replaces a question", () => {
    const good = generate(config, 10);
    const check = (mutate: (v: Record<string, unknown>) => void) => {
      const copy = JSON.parse(JSON.stringify(good)) as Record<string, unknown>;
      mutate(copy);
      return validateStoredSession(copy, bank);
    };
    expect(check(() => undefined).ok).toBe(true);
    expect(check((v) => (v.bankVersion = "old")).ok).toBe(false);
    expect(check((v) => ((v.questionIds as string[])[0] = "gone-question")).ok).toBe(false);
    expect(check((v) => ((v.questionIds as string[])[1] = (v.questionIds as string[])[0]!)).ok).toBe(false); // a repeat
    expect(check((v) => (v.questionIds as string[]).pop()).ok).toBe(false); // wrong length
    expect(check((v) => ((v.questionIds as string[])[0] = bank.byDifficulty.easy[0]!.id)).ok).toBe(false); // mixed difficulty
    expect(check((v) => (v.answers = { "not-in-quiz": "a" })).ok).toBe(false);
    expect(check((v) => (v.answers = { [(v.questionIds as string[])[0]!]: "z" })).ok).toBe(false);
    expect(check((v) => (v.status = "weird")).ok).toBe(false);
    expect(check((v) => (v.startedAt = "yesterday")).ok).toBe(false);
    expect(check((v) => ((v.config as Record<string, unknown>).count = 15)).ok).toBe(false);
    const submittedWithoutResult = check((v) => {
      v.status = "submitted";
      v.submittedAt = "2026-01-01T00:00:00Z";
    });
    expect(submittedWithoutResult.ok).toBe(false);
    expect(validateStoredSession(null, bank).ok).toBe(false);
    expect(validateStoredSession([], bank).ok).toBe(false);
  });

  it("load reports why it discarded, for malformed JSON too", () => {
    const corrupt = memoryStorage({ [QUIZ_SESSION_KEY]: "{not json" });
    expect(loadSession(corrupt, bank)).toEqual({ kind: "discarded", reason: "the saved quiz was damaged" });
    const stale = memoryStorage({ [QUIZ_SESSION_KEY]: JSON.stringify({ ...generate(config, 11), bankVersion: "older" }) });
    const outcome = loadSession(stale, bank);
    expect(outcome.kind).toBe("discarded");
    if (outcome.kind === "discarded") expect(outcome.reason).toMatch(/question set has changed/);
  });

  it("a failing storage never throws", () => {
    const broken: StorageLike = { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); }, removeItem: () => { throw new Error("blocked"); } };
    expect(() => loadSession(broken, bank)).not.toThrow();
    expect(saveSession(broken, generate(config, 12))).toBe(false);
  });

  it("remembers recent questions per difficulty, caps them, and loses old ones so nothing is excluded for good", () => {
    const storage = memoryStorage();
    expect(loadRecent(storage)).toEqual({ easy: [], medium: [], hard: [] });
    rememberQuestions(storage, "easy", ["a", "b"]);
    rememberQuestions(storage, "easy", ["b", "c"]);
    expect(loadRecent(storage).easy).toEqual(["a", "b", "c"]);
    expect(loadRecent(storage).medium).toEqual([]);
    const many = Array.from({ length: RECENT_LIMIT + 50 }, (_, i) => `id-${i}`);
    rememberQuestions(storage, "hard", many);
    expect(loadRecent(storage).hard).toHaveLength(RECENT_LIMIT);
    expect(loadRecent(storage).hard.at(-1)).toBe(`id-${RECENT_LIMIT + 49}`);
    expect(loadRecent(memoryStorage({ [QUIZ_RECENT_KEY]: "garbage" }))).toEqual({ easy: [], medium: [], hard: [] });
  });
});
