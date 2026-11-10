import { describe, expect, it, vi } from "vitest";
import { fireEvent, render as rtlRender, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import type { ReactElement } from "react";
import { TranslatorPanel } from "./TranslatorPanel";
import { fixtureFiles } from "../../test/fixtures";

// The DFA panel loads the dictionary; tests use a small fixture dictionary so assertions are exact.
vi.mock("../../services/slang/slangRepository", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../services/slang/slangRepository")>();
  // Built lazily (the imported fixture is not available while vi.mock is hoisted) and cached, so every call returns the same Dictionary.
  let dictionary: ReturnType<typeof actual.createDictionary> | undefined;
  return { ...actual, loadDictionary: () => Promise.resolve((dictionary ??= actual.createDictionary(fixtureFiles))) };
});

// Recognised-slang entries link to their dictionary page, so the panel needs a router.
const render = (ui: ReactElement) => rtlRender(<MemoryRouter>{ui}</MemoryRouter>);

const typeAndSubmit = (text: string) => {
  fireEvent.change(screen.getByRole("textbox"), { target: { value: text } });
  fireEvent.click(screen.getByRole("button", { name: /^Translate/ }));
};

describe("TranslatorPanel + preprocessing engine", () => {
  it("shows the real preprocessing output for the full Translator page", () => {
    render(<TranslatorPanel variant="full" />);
    typeAndSubmit("BROOO!! No Cap, THAT outfit is FIRE!!!");

    const panel = screen.getByRole("region", { name: "Text preprocessing" });
    expect(within(panel).getByText("Success")).toBeTruthy();
    expect(within(panel).getByText("brooo no cap that outfit is fire")).toBeTruthy();

    const tokenList = within(panel).getByRole("list", { name: "Tokens" });
    expect(within(tokenList).getAllByRole("listitem").map((li) => li.textContent?.replace(/^\d+/, ""))).toEqual(["brooo", "no", "cap", "that", "outfit", "is", "fire"]);
    expect(within(panel).getByText("Unique tokens").nextElementSibling?.textContent).toBe("7");
  });

  it("highlights the exact original text and lists token positions", () => {
    render(<TranslatorPanel variant="full" />);
    typeAndSubmit("Bro, No Cap!");
    const panel = screen.getByRole("region", { name: "Text preprocessing" });
    const marks = Array.from(panel.querySelectorAll("mark")).map((m) => m.textContent);
    expect(marks).toEqual(["Bro", "No", "Cap"]); // original capitalisation preserved
    expect(within(panel).getByText("[5, 7)")).toBeTruthy();
  });

  it("handles empty input gracefully", () => {
    render(<TranslatorPanel variant="full" />);
    fireEvent.click(screen.getByRole("button", { name: /^Translate/ }));
    const panel = screen.getByRole("region", { name: "Text preprocessing" });
    expect(within(panel).getByText("Empty input")).toBeTruthy();
    expect(within(panel).getByText("Input is empty or contains only whitespace.")).toBeTruthy();
  });

  it("shows warnings returned by the engine", () => {
    render(<TranslatorPanel variant="full" />);
    typeAndSubmit("😭😭");
    expect(screen.getByText(/No word tokens were found/)).toBeTruthy();
  });

  it("clears the preprocessing panel when the text is edited or cleared", () => {
    render(<TranslatorPanel variant="full" />);
    typeAndSubmit("no cap");
    expect(screen.queryByRole("region", { name: "Text preprocessing" })).not.toBeNull();
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "no cap!" } });
    expect(screen.queryByRole("region", { name: "Text preprocessing" })).toBeNull();
  });

  it("keeps the existing sample translation working", async () => {
    render(<TranslatorPanel variant="full" />);
    typeAndSubmit("no cap that outfit is fire");
    // The result swaps in through AnimatePresence (mode="wait"), so it appears after the exit animation.
    expect(await screen.findByText("Honestly, that outfit is amazing!")).toBeTruthy();
  });

  it("leaves the compact home preview unchanged (no preprocessing panel)", () => {
    render(<TranslatorPanel variant="compact" />);
    typeAndSubmit("No cap");
    expect(screen.queryByRole("region", { name: "Text preprocessing" })).toBeNull();
  });
});

describe("TranslatorPanel + DFA recognition panel", () => {
  const panel = () => screen.findByRole("region", { name: "Slang recognised by the DFA" });

  it("lists the slang the automaton recognised, from the real dictionary", async () => {
    render(<TranslatorPanel variant="full" />);
    typeAndSubmit("No cap, rizz!");
    const region = await panel();
    expect(await within(region).findByText("Match found")).toBeTruthy();
    const list = within(region).getByRole("list", { name: "Recognized slang" });
    expect(Array.from(list.querySelectorAll(":scope > li > div > p:first-child")).map((p) => p.textContent)).toEqual(["No cap", "rizz"]);
    expect(within(list).getByRole("link", { name: "no cap" }).getAttribute("href")).toBe("/dictionary/no-cap");
    expect(within(list).getByText("No lie; for real.")).toBeTruthy();
    expect(within(region).getByText(/2 expressions recognised/)).toBeTruthy();
  });

  it("marks the recognised slang inside the user's own text", async () => {
    render(<TranslatorPanel variant="full" />);
    typeAndSubmit("Bro, NO CAP honestly");
    const region = await panel();
    await within(region).findByText("Match found");
    expect(Array.from(region.querySelectorAll("mark")).map((m) => m.textContent)).toEqual(["NO CAP"]);
  });

  it("says so when nothing was recognised", async () => {
    render(<TranslatorPanel variant="full" />);
    typeAndSubmit("I am going to university.");
    const region = await panel();
    expect(await within(region).findByText("No match")).toBeTruthy();
    expect(within(region).getByText("No dictionary expression was found in these tokens.")).toBeTruthy();
  });

  it("is not shown for empty input", () => {
    render(<TranslatorPanel variant="full" />);
    fireEvent.click(screen.getByRole("button", { name: /^Translate/ }));
    expect(screen.queryByRole("region", { name: "Slang recognised by the DFA" })).toBeNull();
  });

  it("is not shown on the compact home preview", () => {
    render(<TranslatorPanel variant="compact" />);
    typeAndSubmit("No cap");
    expect(screen.queryByRole("region", { name: "Slang recognised by the DFA" })).toBeNull();
  });
});
