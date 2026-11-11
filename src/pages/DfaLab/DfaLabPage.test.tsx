import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import DfaLabPage from "./DfaLabPage";
import { fixtureFiles } from "../../test/fixtures";

vi.mock("../../services/slang/slangRepository", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../services/slang/slangRepository")>();
  // Built lazily (the imported fixture is not available while vi.mock is hoisted) and cached, so every call returns the same Dictionary.
  let dictionary: ReturnType<typeof actual.createDictionary> | undefined;
  return { ...actual, loadDictionary: () => Promise.resolve((dictionary ??= actual.createDictionary(fixtureFiles))) };
});

const renderLab = () =>
  render(
    <MemoryRouter>
      <DfaLabPage />
    </MemoryRouter>,
  );

/** Types a sentence and runs the DFA once the automaton has been built (the button is disabled until then). */
async function runSentence(text: string) {
  const box = await screen.findByLabelText("Input sentence"); // the visualizer has its own input, labelled differently
  const button = screen.getByRole("button", { name: "Run DFA" }) as HTMLButtonElement;
  await vi.waitFor(() => expect(button.disabled).toBe(false));
  fireEvent.change(box, { target: { value: text } });
  fireEvent.click(button);
}

const value = (scope: HTMLElement, label: string) => within(scope).getByText(label).nextElementSibling?.textContent;

describe("DFA Lab", () => {
  it("shows real statistics of the automaton built from the dictionary", async () => {
    renderLab();
    const stats = await screen.findByLabelText("Automaton statistics");
    expect(value(stats, "Dictionary entries")).toBe("8");
    expect(Number(value(stats, "Patterns"))).toBeGreaterThanOrEqual(8);
    expect(Number(value(stats, "States (Q)"))).toBeGreaterThan(8);
    expect(value(stats, "Alphabet (Σ)")).toMatch(/^\d+ \+ ⊥$/);
  });

  it("runs the DFA and shows status, matches, final state and the transition history", async () => {
    renderLab();
    await runSentence("No cap, rizz!");
    const result = await screen.findByRole("region", { name: "Result" });
    expect(await within(result).findByText("Match found")).toBeTruthy();
    expect(value(result, "Matches")).toBe("2");
    expect(value(result, "Tokens read")).toBe("3");
    expect(value(result, "Start state")).toBe("q0");
    expect(value(result, "Final state")).toMatch(/^q\d+$/);
    expect(within(result).getByRole("list", { name: "Recognized slang" })).toBeTruthy();

    const history = screen.getByRole("region", { name: "Transition history" });
    const rows = within(history).getAllByRole("row").slice(1);
    expect(rows).toHaveLength(3); // one row per token: no, cap, rizz
    const cells = rows.map((r) => within(r).getAllByRole("cell").map((c) => c.textContent));
    expect(cells.map((c) => c[1])).toEqual(["no", "cap", "rizz"]);
    expect(cells[0]![2]).toBe("q0");
    // Every row starts in the state the previous row ended in.
    expect(cells[1]![2]).toBe(cells[0]![3]);
    expect(cells[2]![2]).toBe(cells[1]![3]);
    expect(cells[1]![5]).toBe("no-cap"); // reading "cap" after "no" ends the pattern "no cap"
  });

  it("reports NO_MATCH with a real trace for ordinary text, marking tokens outside the dictionary", async () => {
    renderLab();
    await runSentence("I am going to university");
    const result = await screen.findByRole("region", { name: "Result" });
    expect(await within(result).findByText("No match")).toBeTruthy();
    const history = screen.getByRole("region", { name: "Transition history" });
    expect(within(history).getAllByRole("row")).toHaveLength(1 + 5);
    expect(within(history).getAllByText("(⊥)")).toHaveLength(5);
    expect(within(history).getAllByText("root fallback")).toHaveLength(5);
  });

  it("handles empty input gracefully", async () => {
    renderLab();
    await runSentence("   ");
    const result = await screen.findByRole("region", { name: "Result" });
    expect(await within(result).findByText("Empty input")).toBeTruthy();
    expect(within(result).getByText("Input is empty or contains only whitespace.")).toBeTruthy();
    expect(screen.getByText("No transitions")).toBeTruthy();
  });

  it("runs an example sentence from its chip", async () => {
    renderLab();
    await screen.findByLabelText("Automaton statistics");
    const chip = screen.getByRole("button", { name: /Main character energy/ }) as HTMLButtonElement;
    await vi.waitFor(() => expect(chip.disabled).toBe(false));
    fireEvent.click(chip);
    const result = await screen.findByRole("region", { name: "Result" });
    expect(value(result, "Tokens read")).toBe("5"); // "Main character energy, no cap." = main, character, energy, no, cap
  });

  it("is the Interactive DFA Visualizer page, with the visualizer above the full-dictionary automaton", async () => {
    renderLab();
    expect(screen.getByRole("heading", { level: 1, name: "Interactive DFA Visualizer" })).toBeTruthy();
    expect(screen.getByText("Theory of Automata")).toBeTruthy();
    expect(await screen.findByTestId("dfa-diagram")).toBeTruthy();
    const full = screen.getByRole("heading", { name: "The full dictionary automaton" });
    const visualizer = screen.getByRole("heading", { name: "Execution trace" });
    expect(visualizer.compareDocumentPosition(full) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("only offers visualizer expressions that are in the dictionary", async () => {
    renderLab();
    await screen.findByTestId("dfa-diagram");
    // The fixture dictionary has rizz, sus and no cap among the supported expressions.
    expect(screen.getAllByRole("radio", { name: /^(rizz|sus|no cap)/ })).toHaveLength(3);
    expect(screen.queryByRole("radio", { name: /^delulu/ })).toBeNull();
  });
});
