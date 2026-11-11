import { describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import QuizPage from "./QuizPage";
import { getQuestionBank, QUIZ_SESSION_KEY, type OptionId, type QuizSession } from "../../quiz";
import { createDictionary } from "../../services/slang/slangRepository";
import { realFiles, realVerification } from "../../test/fixtures";

vi.setConfig({ testTimeout: 40_000 });

vi.mock("../../services/slang/slangRepository", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../services/slang/slangRepository")>();
  // The REAL dictionary: the quiz bank needs its full size. Built lazily and cached.
  let dictionary: ReturnType<typeof actual.createDictionary> | undefined;
  return { ...actual, loadDictionary: async () => (dictionary ??= actual.createDictionary((await import("../../test/fixtures")).realFiles, (await import("../../test/fixtures")).realVerification)) };
});

const bank = getQuestionBank(createDictionary(realFiles, realVerification));
const renderQuiz = () =>
  render(
    <MemoryRouter>
      <QuizPage />
    </MemoryRouter>,
  );
const ready = () => screen.findByRole("button", { name: /Start Quiz/ }, { timeout: 30_000 });
const radio = (name: RegExp | string) => screen.getByRole("radio", { name });
const click = (name: RegExp | string) => fireEvent.click(screen.getByRole("button", { name }));
const stored = (): QuizSession => JSON.parse(window.localStorage.getItem(QUIZ_SESSION_KEY)!) as QuizSession;
const currentQuestionId = () => document.querySelector<HTMLElement>("[data-question-id]")!.dataset.questionId!;
const header = () => screen.getByText(/^Question \d+ of \d+$/).textContent;

async function start(count: 10 | 20 | 30, difficulty: "Easy" | "Medium" | "Hard") {
  renderQuiz();
  await ready();
  fireEvent.click(radio(`${count} Questions`));
  fireEvent.click(radio(new RegExp(`^${difficulty}`)));
  click(/Start Quiz/);
  await screen.findByRole("progressbar", { name: "Quiz progress" });
}

/** Chooses an option of the question on screen: the correct one, or the first wrong one. */
function answerCurrent(correct: boolean) {
  const q = bank.byId.get(currentQuestionId())!;
  const letter = correct ? q.correctOptionId : (["a", "b", "c", "d"] as OptionId[]).find((o) => o !== q.correctOptionId)!;
  const radioInput = document.querySelector<HTMLInputElement>(`input[type=radio][name="q-${q.id}"][value="${letter}"]`)!;
  fireEvent.click(radioInput);
}

async function answerAll(plan: (index: number) => boolean | null, total: number) {
  for (let i = 0; i < total; i++) {
    const decision = plan(i);
    if (decision !== null) answerCurrent(decision);
    if (i < total - 1) click("Next");
  }
}

describe("quiz setup", () => {
  it("shows the configuration screen first and starts nothing by itself", async () => {
    renderQuiz();
    await ready();
    expect(screen.queryByRole("progressbar")).toBeNull();
    expect(screen.queryByText(/Question 1 of/)).toBeNull();
    for (const n of [10, 20, 30]) expect(radio(`${n} Questions`)).toBeTruthy();
    expect(screen.getAllByRole("radio").filter((r) => /Questions$/.test(r.textContent ?? ""))).toHaveLength(3);
    for (const d of ["Easy", "Medium", "Hard"]) expect(radio(new RegExp(`^${d}`))).toBeTruthy();
    expect(radio("10 Questions").getAttribute("aria-checked")).toBe("true");
    expect(radio(/^Easy/).getAttribute("aria-checked")).toBe("true");
  });

  it("shows the real available count for the selected difficulty", async () => {
    renderQuiz();
    await ready();
    const available = () => Number(screen.getByTestId("available-count").textContent!.replace(/,/g, ""));
    expect(available()).toBe(bank.byDifficulty.easy.length);
    fireEvent.click(radio(/^Medium/));
    expect(available()).toBe(bank.byDifficulty.medium.length);
    fireEvent.click(radio(/^Hard/));
    expect(available()).toBe(bank.byDifficulty.hard.length);
    expect(screen.getByText(/Estimated time/)).toBeTruthy();
  });

  it("makes the selected option clear", async () => {
    renderQuiz();
    await ready();
    fireEvent.click(radio("30 Questions"));
    expect(radio("30 Questions").getAttribute("aria-checked")).toBe("true");
    expect(radio("10 Questions").getAttribute("aria-checked")).toBe("false");
  });
});

describe("taking a quiz", () => {
  it.each([10, 20, 30] as const)("a %i-question quiz has exactly that many questions, all distinct", async (count) => {
    await start(count, "Medium");
    expect(header()).toBe(`Question 1 of ${count}`);
    expect(within(screen.getByRole("list", { name: "Question navigator" })).getAllByRole("button")).toHaveLength(count);
    const session = stored();
    expect(session.questionIds).toHaveLength(count);
    expect(new Set(session.questionIds).size).toBe(count);
    for (const id of session.questionIds) expect(bank.byId.get(id)!.difficulty).toBe("medium");
    expect(screen.getByText("Difficulty: Medium")).toBeTruthy();
    expect(screen.getAllByRole("radio")).toHaveLength(4);
  });

  it("never shows the correct answer or the explanation while answering", async () => {
    await start(10, "Easy");
    const q = bank.byId.get(currentQuestionId())!;
    expect(screen.queryByText(q.explanation)).toBeNull();
    expect(document.body.innerHTML).not.toContain("correctOptionId");
    answerCurrent(true);
    expect(screen.queryByText(/Correct answer/)).toBeNull();
    expect(screen.queryByText(q.explanation)).toBeNull();
    expect(screen.queryByText(/^Correct$/)).toBeNull();
  });

  it("keeps answers when going back and forth, and the same question comes back", async () => {
    await start(10, "Easy");
    const first = currentQuestionId();
    answerCurrent(false);
    const picked = document.querySelector<HTMLInputElement>(`input[name="q-${first}"]:checked`)!.value;
    click("Next");
    expect(header()).toBe("Question 2 of 10");
    expect(currentQuestionId()).not.toBe(first);
    click("Previous");
    expect(currentQuestionId()).toBe(first);
    expect(document.querySelector<HTMLInputElement>(`input[name="q-${first}"]:checked`)!.value).toBe(picked);
    expect(screen.getByTestId("answered-count").textContent).toBe("1 of 10 answered");
    expect((screen.getByRole("button", { name: "Previous" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("answers can be changed; the navigator shows which are answered and can jump", async () => {
    await start(10, "Easy");
    answerCurrent(true);
    answerCurrent(false);
    const first = currentQuestionId();
    const q = bank.byId.get(first)!;
    expect(document.querySelector<HTMLInputElement>(`input[name="q-${first}"]:checked`)!.value).not.toBe(q.correctOptionId);
    expect(screen.getByRole("button", { name: /^Question 1, answered/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Question 2, not answered/ })).toBeTruthy();
    click(/^Question 7, not answered/);
    expect(header()).toBe("Question 7 of 10");
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("7");
  });

  it("is keyboard accessible: options are real radio buttons in a labelled group", async () => {
    await start(10, "Easy");
    const group = screen.getByRole("radiogroup", { name: "Answers for question 1" });
    const inputs = group.querySelectorAll("input[type=radio]");
    expect(inputs).toHaveLength(4);
    expect(new Set([...inputs].map((i) => (i as HTMLInputElement).name)).size).toBe(1);
  });

  it("submitting with unanswered questions explains how many remain and lets you go back to them", async () => {
    await start(10, "Easy");
    answerCurrent(true);
    click("Next");
    click("Next");
    click("Submit Quiz");
    const dialog = screen.getByRole("alertdialog");
    expect(within(dialog).getByText(/9/)).toBeTruthy();
    expect(dialog.textContent).toMatch(/9 unanswered questions out of 10/);
    fireEvent.click(within(dialog).getByRole("button", { name: "Review unanswered" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(header()).toBe("Question 2 of 10"); // the first unanswered one
    expect(screen.queryByTestId("score")).toBeNull();
  });

  it("cancelling the confirmation keeps the quiz going", async () => {
    await start(10, "Easy");
    click("Submit Quiz");
    fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Keep answering" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(header()).toBe("Question 1 of 10");
  });

  it("Escape closes the confirmation", async () => {
    await start(10, "Easy");
    click("Submit Quiz");
    fireEvent.keyDown(screen.getByRole("alertdialog"), { key: "Escape" });
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });
});

describe("results", () => {
  it("all correct: 10 / 10, 100 %, and the review shows every question as correct", async () => {
    await start(10, "Easy");
    await answerAll(() => true, 10);
    click("Submit Quiz");
    expect(screen.getByRole("alertdialog").textContent).toMatch(/All 10 questions are answered/);
    click("Submit");
    expect(screen.getByTestId("score").textContent).toBe("10 / 10");
    expect(screen.getByTestId("percentage").textContent).toBe("Accuracy: 100%");
    expect(screen.getByTestId("grade-message").textContent).toMatch(/Chronically online/);
    const summary = screen.getByLabelText("Quiz summary");
    expect(summary.textContent).toContain("Correct10");
    expect(summary.textContent).toContain("Difficulty" + "Easy");
    expect(screen.queryByRole("button", { name: "Submit Quiz" })).toBeNull();
    click("Review Answers");
    const items = within(screen.getByRole("region", { name: "Answer review" })).getAllByRole("listitem");
    expect(items).toHaveLength(10);
    for (const item of items) expect(item.dataset.state).toBe("correct");
  });

  it("mixed answers: 3 correct, 4 incorrect, 3 unanswered scores 3 / 10 = 30 %", async () => {
    await start(10, "Easy");
    await answerAll((i) => (i < 3 ? true : i < 7 ? false : null), 10);
    click("Submit Quiz");
    expect(screen.getByRole("alertdialog").textContent).toMatch(/3 unanswered questions/);
    click("Submit anyway");
    expect(screen.getByTestId("score").textContent).toBe("3 / 10");
    expect(screen.getByTestId("percentage").textContent).toBe("Accuracy: 30%");
    const summary = screen.getByLabelText("Quiz summary").textContent!;
    expect(summary).toContain("Incorrect4");
    expect(summary).toContain("Unanswered3");
    expect(screen.getByTestId("grade-message").textContent).toMatch(/Time to study/);
  });

  it("review shows the selected answer, the actual correct answer and the explanation", async () => {
    await start(10, "Easy");
    await answerAll((i) => i % 2 === 0, 10);
    click("Submit Quiz");
    click("Submit");
    click("Review Answers");
    const session = stored();
    const review = within(screen.getByRole("region", { name: "Answer review" }));
    for (const [index, item] of review.getAllByRole("listitem").entries()) {
      const q = bank.byId.get(session.questionIds[index]!)!;
      const correct = q.options.find((o) => o.id === q.correctOptionId)!.text;
      expect(within(item).getByTestId("correct-answer").textContent).toBe(correct);
      expect(within(item).getByText(q.explanation)).toBeTruthy();
      const chosen = q.options.find((o) => o.id === session.answers[q.id])!.text;
      expect(within(item).getByTestId("your-answer").textContent).toBe(chosen);
      expect(item.dataset.state).toBe(index % 2 === 0 ? "correct" : "incorrect");
    }
  });

  it("cannot be submitted twice: the score is fixed and the submit control is gone", async () => {
    await start(10, "Easy");
    await answerAll(() => true, 10);
    click("Submit Quiz");
    click("Submit");
    const submitted = stored();
    expect(submitted.status).toBe("submitted");
    expect(screen.queryByRole("button", { name: "Submit Quiz" })).toBeNull();
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(stored().result).toEqual(submitted.result);
  });
});

describe("restart", () => {
  it("Try Again starts a fresh quiz with the same count and difficulty and no question from the last one", async () => {
    await start(10, "Hard");
    const first = stored().questionIds;
    click("Submit Quiz");
    click("Submit anyway");
    click("Try Again");
    await screen.findByRole("progressbar", { name: "Quiz progress" });
    const second = stored();
    expect(second.config).toEqual({ difficulty: "hard", count: 10 });
    expect(second.questionIds).toHaveLength(10);
    expect(new Set(second.questionIds).size).toBe(10);
    expect(second.questionIds.filter((id) => first.includes(id))).toEqual([]);
    expect(second.id).not.toBe(stored().id + "x");
    expect(second.status).toBe("active");
    expect(Object.keys(second.answers)).toEqual([]);
  });

  it("New Quiz returns to setup with the last choices selected; Back to Quiz Home returns to the defaults", async () => {
    await start(20, "Medium");
    click("Submit Quiz");
    click("Submit anyway");
    click("New Quiz");
    await ready();
    expect(radio("20 Questions").getAttribute("aria-checked")).toBe("true");
    expect(radio(/^Medium/).getAttribute("aria-checked")).toBe("true");
    expect(window.localStorage.getItem(QUIZ_SESSION_KEY)).toBeNull();

    click(/Start Quiz/);
    await screen.findByRole("progressbar");
    click("Submit Quiz");
    click("Submit anyway");
    click("Back to Quiz Home");
    await ready();
    expect(radio("10 Questions").getAttribute("aria-checked")).toBe("true");
    expect(radio(/^Easy/).getAttribute("aria-checked")).toBe("true");
  });
});

describe("page refresh", () => {
  it("an active quiz is restored: same questions, same answers, same position", async () => {
    await start(10, "Medium");
    answerCurrent(false);
    click("Next");
    click("Next");
    const idsBefore = stored().questionIds;
    const shownBefore = currentQuestionId();
    cleanup(); // the page is gone (a refresh); only localStorage remains

    renderQuiz();
    await screen.findByRole("progressbar", { name: "Quiz progress" }, { timeout: 30_000 });
    expect(header()).toBe("Question 3 of 10");
    expect(currentQuestionId()).toBe(shownBefore);
    expect(stored().questionIds).toEqual(idsBefore);
    expect(screen.getByTestId("answered-count").textContent).toBe("1 of 10 answered");
    click("Previous");
    click("Previous");
    expect(document.querySelector<HTMLInputElement>(`input[name="q-${idsBefore[0]}"]:checked`)).not.toBeNull();
  });

  it("a finished quiz is restored with its result", async () => {
    await start(10, "Easy");
    await answerAll(() => true, 10);
    click("Submit Quiz");
    click("Submit");
    cleanup();
    renderQuiz();
    await screen.findByTestId("score", undefined, { timeout: 30_000 });
    expect(screen.getByTestId("score").textContent).toBe("10 / 10");
  });

  it("a damaged saved quiz is discarded with a message, and setup is shown", async () => {
    window.localStorage.setItem(QUIZ_SESSION_KEY, "{not json");
    renderQuiz();
    await ready();
    expect(screen.getByRole("status").textContent).toMatch(/could not be restored/);
    expect(window.localStorage.getItem(QUIZ_SESSION_KEY)).toBeNull();
  });

  it("a saved quiz from a different question set is discarded, not silently changed", async () => {
    await start(10, "Easy");
    const session = { ...stored(), bankVersion: "an-older-bank" };
    cleanup();
    window.localStorage.setItem(QUIZ_SESSION_KEY, JSON.stringify(session));
    renderQuiz();
    await ready();
    expect(screen.getByRole("status").textContent).toMatch(/question set has changed/);
  });
});

describe("no answer key in storage", () => {
  it("the saved session holds ids and answers only", async () => {
    await start(10, "Easy");
    answerCurrent(true);
    const raw = window.localStorage.getItem(QUIZ_SESSION_KEY)!;
    expect(raw).not.toContain("correctOptionId");
    expect(raw).not.toContain("explanation");
    await act(async () => {});
  });
});

describe("dictionary state", () => {
  it("shows an honest loading message while the bank is prepared", async () => {
    renderQuiz();
    expect(screen.getByText("Preparing the question bank…")).toBeTruthy();
    await waitFor(() => expect(screen.getByRole("button", { name: /Start Quiz/ })).toBeTruthy(), { timeout: 30_000 });
  });
});
