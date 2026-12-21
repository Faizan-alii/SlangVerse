import { describe, expect, it, vi } from "vitest";
import { configure, fireEvent, render as rtlRender, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import type { ReactElement } from "react";
import { TranslatorPanel } from "./TranslatorPanel";
import { fixtureFiles } from "../../test/fixtures";

// The first async assertion builds the DFA and regex engines; on a busy machine (40 test files in parallel) that can
// exceed Testing Library's 1 s default wait, which made this file flaky. The wait is longer, the assertions are unchanged.
configure({ asyncUtilTimeout: 8000 });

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

describe("TranslatorPanel + Translation Engine (Phase 06)", () => {
  it("shows the real translation, built from the dictionary meanings", async () => {
    render(<TranslatorPanel variant="full" />);
    typeAndSubmit("No cap, the film was mid!");
    const text = await screen.findByTestId("translated-text");
    expect(text.textContent).toBe("No lie, the film was average!");
    expect(Array.from(text.querySelectorAll("mark")).map((m) => m.textContent)).toEqual(["No lie", "average"]);
  });

  it("lists the detected slang with its meaning, category and which engines recognised it", async () => {
    render(<TranslatorPanel variant="full" />);
    typeAndSubmit("No cap, rizz!");
    const list = await screen.findByRole("list", { name: "Detected slang" });
    const items = within(list).getAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(within(items[0]!).getByText("No cap")).toBeTruthy();
    expect(within(items[0]!).getByText("No lie; for real.")).toBeTruthy();
    expect(within(items[0]!).getByText("DFA + Regex")).toBeTruthy();
    expect(within(items[0]!).getByRole("link", { name: "Dictionary entry" }).getAttribute("href")).toBe("/dictionary/no-cap");
    expect(screen.getByLabelText("Translation summary").textContent).toMatch(/2 slang occurrences · 2 replaced · DFA 2 · Regex 2 · confirmed by both 2/);
  });

  it("flags a term with several meanings and keeps the other meanings available", async () => {
    render(<TranslatorPanel variant="full" />);
    typeAndSubmit("Beta, come here");
    const list = await screen.findByRole("list", { name: "Detected slang" });
    expect(within(list).getByText("2 meanings")).toBeTruthy();
    expect(within(list).getByText("Other meanings")).toBeTruthy();
    expect(list.textContent).toContain("Son or child (affectionate).");
  });

  it("says so when no slang was replaced, and leaves the text unchanged", async () => {
    render(<TranslatorPanel variant="full" />);
    typeAndSubmit("I am going to university.");
    const text = await screen.findByTestId("translated-text");
    expect(text.textContent).toBe("I am going to university.");
    expect(screen.getByText(/No slang from the dictionary was replaced/)).toBeTruthy();
    expect(screen.queryByRole("list", { name: "Detected slang" })).toBeNull();
  });

  it("handles empty input", async () => {
    render(<TranslatorPanel variant="full" />);
    fireEvent.click(screen.getByRole("button", { name: /^Translate/ }));
    expect((await screen.findAllByText("Type something first.")).length).toBeGreaterThan(0);
  });

  it("copies the translated sentence", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    render(<TranslatorPanel variant="full" />);
    typeAndSubmit("No cap");
    fireEvent.click(await screen.findByRole("button", { name: "Copy translation" }));
    await vi.waitFor(() => expect(writeText).toHaveBeenCalledWith("No lie"));
  });

  it("clears the translation when the text is edited or cleared", async () => {
    render(<TranslatorPanel variant="full" />);
    typeAndSubmit("No cap");
    await screen.findByTestId("translated-text");
    fireEvent.click(screen.getByRole("button", { name: /Clear/ }));
    await vi.waitFor(() => expect(screen.queryByTestId("translated-text")).toBeNull());
    expect(screen.getByRole("textbox")).toHaveProperty("value", "");
  });

  it("keeps the DFA and Regex panels as separate results next to the translation", async () => {
    render(<TranslatorPanel variant="full" />);
    typeAndSubmit("No cap, rizz!");
    expect(await screen.findByRole("region", { name: "Slang recognised by the DFA" })).toBeTruthy();
    expect(await screen.findByRole("region", { name: "Slang found by the Regex engine" })).toBeTruthy();
  });

  it("the compact home preview shows the same real translation, without the detail panels", async () => {
    render(<TranslatorPanel variant="compact" />);
    typeAndSubmit("No cap, the film was mid!");
    const text = await screen.findByTestId("translated-text");
    expect(text.textContent).toBe("No lie, the film was average!");
    const pills = screen.getByRole("list", { name: "Detected slang" });
    expect(within(pills).getAllByRole("listitem").map((li) => li.textContent)).toEqual(["No cap → No lie", "mid → average"]);
    expect(screen.queryByLabelText("Translation summary")).toBeNull();
    expect(screen.queryByRole("region", { name: "Text preprocessing" })).toBeNull();
    expect(screen.queryByText(/Hand-written sample/)).toBeNull();
  });
});

describe("TranslatorPanel + search history (Phase 08)", () => {
  const historyItems = () => JSON.parse(window.localStorage.getItem("slangverse_search_history_v1") ?? '{"items":[]}').items as Array<{ id: string; originalText: string; translatedText?: string; detectedSlang: string[]; status: string; searchedAt: string }>;

  it("saves a completed translation with its result, detected slang, time and status", async () => {
    render(<TranslatorPanel variant="full" />);
    typeAndSubmit("No cap, rizz!");
    await screen.findByTestId("translated-text");
    const items = historyItems();
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ originalText: "No cap, rizz!", translatedText: "No lie, charm!", status: "translated", detectedSlang: ["no cap", "rizz"] });
    expect(Number.isNaN(Date.parse(items[0]!.searchedAt))).toBe(false);
  });

  it("records a sentence without slang as no_slang_found", async () => {
    render(<TranslatorPanel variant="full" />);
    typeAndSubmit("I am going to university.");
    await screen.findByTestId("translated-text");
    expect(historyItems()[0]).toMatchObject({ originalText: "I am going to university.", status: "no_slang_found", detectedSlang: [] });
  });

  it("does not save an empty submission", async () => {
    render(<TranslatorPanel variant="full" />);
    fireEvent.click(screen.getByRole("button", { name: /^Translate/ }));
    await screen.findAllByText("Type something first.");
    expect(historyItems()).toEqual([]);
  });

  it("saves the same text once, with the newest first when different texts are searched", async () => {
    render(<TranslatorPanel variant="full" />);
    typeAndSubmit("No cap");
    await screen.findByTestId("translated-text");
    typeAndSubmit("rizz");
    await vi.waitFor(() => expect(historyItems()).toHaveLength(2));
    typeAndSubmit("no cap");
    await vi.waitFor(() => expect(historyItems().map((i) => i.originalText)).toEqual(["no cap", "rizz"]));
  });

  it("the home preview saves its searches too", async () => {
    render(<TranslatorPanel variant="compact" />);
    typeAndSubmit("No cap");
    await screen.findByTestId("translated-text");
    expect(historyItems().map((i) => i.originalText)).toEqual(["No cap"]);
  });

  it("opening a search from the history translates it without saving it again", async () => {
    window.localStorage.setItem("slangverse_search_history_v1", JSON.stringify({ version: 1, items: [{ id: "h-old", originalText: "No cap, rizz!", translatedText: "old", detectedSlang: [], searchedAt: "2026-01-01T00:00:00.000Z", status: "translated" }] }));
    rtlRender(
      <MemoryRouter initialEntries={["/translator?q=No%20cap%2C%20rizz!&from=history"]}>
        <TranslatorPanel variant="full" />
      </MemoryRouter>,
    );
    expect((await screen.findByTestId("translated-text")).textContent).toBe("No lie, charm!");
    expect((screen.getByRole("textbox") as HTMLTextAreaElement).value).toBe("No cap, rizz!");
    const items = historyItems();
    expect(items).toHaveLength(1);
    expect(items[0]!.id).toBe("h-old"); // unchanged: not saved again
    expect(items[0]!.translatedText).toBe("old");
  });
});
