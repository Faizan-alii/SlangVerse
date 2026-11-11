import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import QuizPage from "./QuizPage";
import { QUIZ_SESSION_KEY } from "../../quiz";
import { fixtureFiles } from "../../test/fixtures";

// A dictionary of only 8 entries: far too small for a 10-question quiz, so the quiz must refuse to start.
vi.mock("../../services/slang/slangRepository", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../services/slang/slangRepository")>();
  let dictionary: ReturnType<typeof actual.createDictionary> | undefined;
  return { ...actual, loadDictionary: () => Promise.resolve((dictionary ??= actual.createDictionary(fixtureFiles))) };
});

describe("a question bank that is too small", () => {
  it("disables Start Quiz, says exactly why, and never reduces the count or mixes difficulties", async () => {
    render(
      <MemoryRouter>
        <QuizPage />
      </MemoryRouter>,
    );
    await screen.findByRole("button", { name: /Start Quiz/ });
    const startButton = () => screen.getByRole("button", { name: /Start Quiz/ }) as HTMLButtonElement;
    const available = () => Number(screen.getByTestId("available-count").textContent!.replace(/,/g, ""));

    // This tiny dictionary cannot fill 30 questions of any difficulty.
    for (const difficulty of [/^Easy/, /^Medium/, /^Hard/]) {
      fireEvent.click(screen.getByRole("radio", { name: difficulty }));
      expect(available()).toBeLessThan(30);
      for (const count of [10, 20, 30]) {
        fireEvent.click(screen.getByRole("radio", { name: `${count} Questions` }));
        const enough = available() >= count;
        expect(startButton().disabled, `${difficulty} ${count} with ${available()} available`).toBe(!enough);
        if (!enough) {
          const text = screen.getByRole("alert").textContent!;
          expect(text).toContain(`only ${available()} unique`);
          expect(text).toContain(`${count}-question quiz cannot be made`);
        } else {
          expect(screen.queryByRole("alert")).toBeNull();
        }
      }
    }
    fireEvent.click(screen.getByRole("radio", { name: "30 Questions" }));
    fireEvent.click(startButton());
    expect(window.localStorage.getItem(QUIZ_SESSION_KEY)).toBeNull();
    expect(screen.queryByRole("progressbar")).toBeNull();
  });
});
