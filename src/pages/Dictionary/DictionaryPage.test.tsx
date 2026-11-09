import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import DictionaryPage from "./DictionaryPage";
import SlangDetailPage from "./SlangDetailPage";
import { createDictionary } from "../../services/slang/slangRepository";
import { fixtureFiles } from "../../test/fixtures";

// The UI tests use the small fixture so assertions are exact; the repository's loader is replaced.
vi.mock("../../services/slang/slangRepository", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../services/slang/slangRepository")>();
  return { ...actual, loadDictionary: () => Promise.resolve(actual.createDictionary(fixtureFiles)) };
});

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/dictionary" element={<DictionaryPage />} />
        <Route path="/dictionary/:entryId" element={<SlangDetailPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

const cardTerms = () => screen.queryAllByRole("heading", { level: 3 }).map((h) => h.textContent);

describe("DictionaryPage", () => {
  it("loads and shows every entry as a card", async () => {
    renderAt("/dictionary");
    expect(await screen.findByText("Showing all 8 terms")).toBeTruthy();
    expect(cardTerms()).toEqual(["beta", "fr", "iykyk", "mid", "no cap", "rizz", "sus", "wtf"]);
    expect(screen.getByText(`${createDictionary(fixtureFiles).entries.length} slang terms across 4 categories. Search by word, meaning, abbreviation or spelling.`)).toBeTruthy();
  });

  it("shows correct card information, including a mature label", async () => {
    renderAt("/dictionary");
    await screen.findByText("Showing all 8 terms");
    const card = screen.getByRole("link", { name: /wtf/i });
    expect(within(card).getByText("Shock or disbelief.")).toBeTruthy();
    expect(within(card).getByText("Abbreviations")).toBeTruthy();
    expect(within(card).getByText("Vulgar")).toBeTruthy();
    expect(within(screen.getByRole("link", { name: /beta/i })).getByText("2 meanings")).toBeTruthy();
  });

  it("updates results when searching (debounced)", async () => {
    renderAt("/dictionary");
    await screen.findByText("Showing all 8 terms");
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "suspicious" } });
    await waitFor(() => expect(cardTerms()).toEqual(["sus"]));
    expect(screen.getByText("1 match")).toBeTruthy();
  });

  it("reads the query from the URL", async () => {
    renderAt("/dictionary?q=nocap");
    await waitFor(() => expect(cardTerms()).toEqual(["no cap"]));
  });

  it("filters by category and can clear filters", async () => {
    renderAt("/dictionary");
    await screen.findByText("Showing all 8 terms");
    fireEvent.click(screen.getByRole("button", { name: /^Abbreviations/ }));
    await waitFor(() => expect(cardTerms()).toEqual(["fr", "iykyk", "wtf"]));
    fireEvent.click(screen.getByRole("button", { name: /^All$/ }));
    await waitFor(() => expect(cardTerms()).toHaveLength(8));
  });

  it("hides mature entries on request", async () => {
    renderAt("/dictionary");
    await screen.findByText("Showing all 8 terms");
    fireEvent.click(screen.getByLabelText("Hide mature language"));
    await waitFor(() => expect(cardTerms()).not.toContain("wtf"));
  });

  it("shows an empty state with a reset", async () => {
    renderAt("/dictionary?q=zzqxv");
    expect(await screen.findByText("No slang matches that.")).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: "Clear filters" }).at(-1)!);
    await waitFor(() => expect(cardTerms()).toHaveLength(8));
  });

  it("warns about punctuation-only searches", async () => {
    renderAt("/dictionary");
    await screen.findByText("Showing all 8 terms");
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "!!!" } });
    expect(screen.getByText("Searches need at least one letter or number.")).toBeTruthy();
  });

  it("opens the detail view from a card", async () => {
    renderAt("/dictionary");
    await screen.findByText("Showing all 8 terms");
    fireEvent.click(screen.getByRole("link", { name: /beta/i }));
    expect(await screen.findByRole("heading", { level: 1, name: "beta" })).toBeTruthy();
    expect(screen.getByText("2 meanings")).toBeTruthy();
    expect(screen.getByText("Son or child (affectionate).")).toBeTruthy();
    // "Mildly rude" entries are labelled in the facts panel but get no content-note banner.
    expect(screen.queryByText(/Content note/)).toBeNull();
    expect(screen.getByText("Mildly rude")).toBeTruthy();
  });
});

describe("SlangDetailPage", () => {
  it("shows expansion, examples and editorial source status", async () => {
    renderAt("/dictionary/iykyk");
    expect(await screen.findByRole("heading", { level: 1, name: "iykyk" })).toBeTruthy();
    expect(screen.getByText("Stands for “if you know, you know”")).toBeTruthy();
    expect(screen.getByText("That spot... iykyk.")).toBeTruthy();
    expect(screen.getAllByText("Editorial").length).toBeGreaterThan(0);
  });

  it("shows a content note for vulgar terms", async () => {
    renderAt("/dictionary/wtf");
    expect(await screen.findByText(/Content note: vulgar language/)).toBeTruthy();
  });

  it("handles unknown ids", async () => {
    renderAt("/dictionary/not-a-real-term");
    expect(await screen.findByText("Term not found.")).toBeTruthy();
  });
});
